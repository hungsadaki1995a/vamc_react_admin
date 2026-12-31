import { useMemo, useState } from 'react';
import i18n from '@/lib/i18n';
import { useTranslation } from 'react-i18next';
import { Alert } from 'antd';
import { useNotify } from '@/hooks/use-notify';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { useMenuStore } from '@/stores/menu-store';
import type { MenuSeCd, MenuSetting, SaveMenuSettingRequest } from '@/api/system/menu-setting-api';
import { SysPage, SysSplit, SysTitleBar } from '@/components/common/sys-ui/SysListUi';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import { useFieldErrors } from '@/hooks/use-field-errors';
import { apiErrorCode, errorMessage } from '@/utils/system-utils';
import { buildMenuTree, isFixedWebMenu, menuName, parentCodes, visibleNodes } from './menu-tree';
import type { MenuMove, MenuNode } from './menu-tree';
import {
  REQUIRED_MENU_FIELDS,
  emptyMenuForm,
  menuCodePattern,
  sameMenuForm,
  toMenuForm,
} from './menu-settings-form';
import type { MenuForm, MenuFormKey } from './menu-settings-form';
import MenuSettingsTree from './MenuSettingsTree';
import MenuSettingsDetail from './MenuSettingsDetail';
import type { MenuPosition } from './MenuSettingsDetail';
import { useMenuSettings, useMoveMenuSetting, useSaveMenuSetting } from './use-menu-settings';

// Menu Settings (VPA09010101, menuSeCd=W) and Admin Menu Settings (VPA09020101, menuSeCd=A):
// same layout and rules for both (Figma 4268-129258 / 4268-129472): tree on the left (drag & drop saved on drop),
// details of the selected menu on the right, at most 3 levels. No delete.

interface Props {
  menuSeCd: MenuSeCd;
}

/** Selected menu: `menuCd` null = unsaved draft under `upMenuCd`. */
interface Selection {
  menuCd: string | null;
  upMenuCd: string;
}

const MAX_DEPTH = 3;

const getScreen = () =>
  ({
    W: {
      title: i18n.t('system.menuSettings'),
      breadcrumb: [
        i18n.t('system.systemOperationManagement'),
        i18n.t('system.nplPlatformManagement'),
        i18n.t('system.menuSettings'),
      ],
    },
    A: {
      title: i18n.t('system.adminMenuSettings'),
      breadcrumb: [
        i18n.t('system.systemOperationManagement'),
        i18n.t('system.adminManagement'),
        i18n.t('system.adminMenuSettings'),
      ],
    },
  }) as const;

const EMPTY_FORM = emptyMenuForm();

export default function MenuSettings({ menuSeCd }: Props) {
  const { t } = useTranslation();
  const screen = getScreen()[menuSeCd];
  const maxDepth = MAX_DEPTH;
  const { toast } = useNotify();
  const { guardDiscard: guardDiscardBase } = useSysDialogs();
  // C01 of this screen's message map: "Unsaved changes will be lost. Leave? [Cancel] [Leave]".
  const guardDiscard = (dirty: boolean, proceed: () => void) =>
    guardDiscardBase(dirty, proceed, 'leave', SYS_DIALOG_LABELS.cancel);
  const { canWrite } = useMenuPermission();

  const { data, isLoading, error } = useMenuSettings(menuSeCd);
  const saveMenu = useSaveMenuSetting();
  const moveMenu = useMoveMenuSetting();
  const { errors, setError, clearError, clearAll, checkRequired, applyApiError } =
    useFieldErrors<MenuFormKey>();

  const [selection, setSelection] = useState<Selection | null>(null);
  const [baseline, setBaseline] = useState<MenuForm>(EMPTY_FORM);
  const [form, setForm] = useState<MenuForm>(EMPTY_FORM);
  // Tree starts collapsed with [Expand All] (design); nodes the user opens are kept here.
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());

  const tree = useMemo(() => buildMenuTree(data ?? []), [data]);
  const expandable = useMemo(() => parentCodes(tree), [tree]);
  const collapsed = useMemo<ReadonlySet<string>>(
    () => new Set(expandable.filter((cd) => !expanded.has(cd))),
    [expandable, expanded],
  );
  const visible = useMemo(() => visibleNodes(tree, collapsed), [tree, collapsed]);
  const allExpanded = expandable.every((cd) => !collapsed.has(cd));

  const isNew = selection !== null && selection.menuCd === null;
  const selectedNode = selection?.menuCd ? tree.byCd.get(selection.menuCd) : undefined;
  const useLocked = Boolean(selectedNode && isFixedWebMenu(menuSeCd, selectedNode.menu));
  const dirty = selection !== null && !sameMenuForm(form, baseline);

  const load = (next: Selection, values: MenuForm) => {
    setSelection(next);
    setBaseline(values);
    setForm(values);
    clearAll();
  };

  const handleSelect = (node: MenuNode<MenuSetting>) => {
    if (selection?.menuCd === node.menu.menuCd) return;
    guardDiscard(dirty, () =>
      load({ menuCd: node.menu.menuCd, upMenuCd: node.menu.upMenuCd }, toMenuForm(node.menu)),
    );
  };

  const startDraft = (upMenuCd: string) => {
    guardDiscard(dirty, () => {
      load({ menuCd: null, upMenuCd }, emptyMenuForm());
      setExpanded((prev) => (prev.has(upMenuCd) ? prev : new Set(prev).add(upMenuCd)));
    });
  };

  const handleChange = (patch: Partial<MenuForm>) => {
    setForm((prev) => ({ ...prev, ...patch }));
    (Object.keys(patch) as MenuFormKey[]).forEach(clearError);
  };

  const toggleNode = (menuCd: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(menuCd)) next.delete(menuCd);
      else next.add(menuCd);
      return next;
    });

  const toggleAll = () => setExpanded(allExpanded ? new Set() : new Set(expandable));

  const handleMove = async (menuCd: string, move: MenuMove) => {
    try {
      await moveMenu.mutateAsync({ menuCd, request: move });
      toast.success(SYS_MESSAGES.updated);
      void useMenuStore.getState().reloadMenus();
    } catch (e) {
      if (apiErrorCode(e) === 'MNU006')
        toast.error(t('messages.system.menu.cannotPlaceBelow', { maxDepth }));
      else toast.error(errorMessage(e));
    }
  };

  const handleSave = async () => {
    if (!selection) return;
    if (!checkRequired(form, REQUIRED_MENU_FIELDS)) return;
    if (isNew) {
      if (!menuCodePattern(menuSeCd).test(form.menuCd)) {
        setError('menuCd', t('messages.system.menu.codePattern', { prefix: menuSeCd }));
        return;
      }
      if (tree.byCd.has(form.menuCd) || form.menuCd === tree.rootCd) {
        setError('menuCd', SYS_MESSAGES.duplicate(t('messages.sys.items.menuCode')));
        return;
      }
    }

    const stored = selectedNode?.menu;
    const request: SaveMenuSettingRequest = {
      menuSeCd,
      menuCd: form.menuCd,
      // Parent from the current tree: a drag & drop may have moved the menu since it was selected.
      upMenuCd: stored?.upMenuCd ?? selection.upMenuCd,
      menuNmVn: form.menuNmVn.trim(),
      menuNmEn: form.menuNmEn.trim(),
      // Web Path / Screen ID and Show in Menu are no longer on the screen: keep the stored values.
      menuUrlAddr: stored?.menuUrlAddr || undefined,
      lblCd: form.lblCd,
      menuExpln: stored?.menuExpln,
      useYn: useLocked ? 'Y' : form.useYn,
      menuExpsrYn: stored?.menuExpsrYn,
    };

    try {
      await saveMenu.mutateAsync({ isEdit: !isNew, request });
      toast.success(isNew ? SYS_MESSAGES.registered : SYS_MESSAGES.updated);
      load({ menuCd: form.menuCd, upMenuCd: request.upMenuCd }, form);
      void useMenuStore.getState().reloadMenus();
    } catch (e) {
      const handled = applyApiError(e, {
        MNU002: ['menuCd', SYS_MESSAGES.duplicate(t('messages.sys.items.menuCode'))],
        MNU012: ['lblCd', t('messages.system.menu.labelUsedByOther')],
        MNU014: ['lblCd', t('messages.system.menu.labelNotRegistered')],
      });
      if (handled) return;
      if (apiErrorCode(e) === 'MNU006')
        toast.error(t('messages.system.menu.cannotAddBelow', { maxDepth }));
      else toast.error(errorMessage(e));
    }
  };

  // Title / Location of the detail panel.
  const parentNode = selection
    ? tree.byCd.get(selectedNode?.menu.upMenuCd ?? selection.upMenuCd)
    : undefined;
  const parentPath = parentNode ? [...parentNode.path, parentNode.menu].map(menuName) : [];
  const formName = menuName({ menuNmEn: form.menuNmEn, menuNmVn: form.menuNmVn });
  const title = selectedNode ? menuName(selectedNode.menu) : formName || t('system.newMenu');
  const location = [...parentPath, title].join(' > ');

  // Parent Menu Code / Menu Level / Menu Order: read-only, from the tree position ('-' parent for top menus).
  // The list is refetched after a drag & drop, so these follow a move at once.
  const position: MenuPosition = (() => {
    if (!selection) return { parentCd: '-', level: 0, order: 0 };
    if (selectedNode) {
      const parent = selectedNode.path.length
        ? tree.byCd.get(selectedNode.menu.upMenuCd)
        : undefined;
      const siblings = parent ? parent.children : tree.roots;
      return {
        parentCd: parent ? parent.menu.menuCd : '-',
        level: selectedNode.level,
        order: siblings.indexOf(selectedNode) + 1,
      };
    }
    // Draft: appended at the end of its parent's submenus.
    const parent = tree.byCd.get(selection.upMenuCd);
    return {
      parentCd: parent ? parent.menu.menuCd : '-',
      level: (parent?.level ?? 0) + 1,
      order: (parent ? parent.children : tree.roots).length + 1,
    };
  })();

  const addSubDisabled = !selectedNode || selectedNode.level >= MAX_DEPTH;

  return (
    <SysPage fill>
      <SysTitleBar title={screen.title} breadcrumb={[...screen.breadcrumb]} />
      {error && (
        <Alert
          type="error"
          showIcon
          title={t('messages.system.menu.loadListFailed')}
          description={error.message}
        />
      )}
      <SysSplit
        ratio="minmax(340px, 3fr) 7fr"
        left={
          <MenuSettingsTree
            tree={tree}
            visible={visible}
            collapsed={collapsed}
            allExpanded={allExpanded}
            selectedCd={selection?.menuCd}
            draft={
              isNew && selection
                ? { upMenuCd: selection.upMenuCd, name: formName, useYn: form.useYn }
                : null
            }
            maxDepth={maxDepth}
            canWrite={canWrite}
            addSubDisabled={addSubDisabled}
            loading={isLoading}
            moving={moveMenu.isPending}
            onToggle={toggleNode}
            onToggleAll={toggleAll}
            onSelect={handleSelect}
            onAddSub={() => selectedNode && startDraft(selectedNode.menu.menuCd)}
            onAddTop={() => tree.rootCd && startDraft(tree.rootCd)}
            onMove={(menuCd, move) => void handleMove(menuCd, move)}
          />
        }
        right={
          <MenuSettingsDetail
            active={selection !== null}
            isNew={isNew}
            title={title}
            location={location}
            position={position}
            form={form}
            errors={errors}
            canWrite={canWrite}
            useLocked={useLocked}
            saving={saveMenu.isPending}
            onChange={handleChange}
            onCancel={() => {
              setForm(baseline);
              clearAll();
            }}
            onSave={() => void handleSave()}
          />
        }
      />
    </SysPage>
  );
}
