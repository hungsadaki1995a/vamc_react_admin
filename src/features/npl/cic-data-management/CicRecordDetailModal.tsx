import { useTranslation } from 'react-i18next';
import FullscreenLoading from '@/components/common/loading/FullscreenLoading';
import {
  SysField,
  SysFieldGrid,
  SysFormModal,
  SysFormSection,
} from '@/components/common/sys-ui/SysFormUi';
import type { CicRow } from '@/api/npl/cic-api';
import PanelLoadError from '../_shared/PanelLoadError';
import { useCodeGroups } from '../_shared/use-code-groups';
import type { CicSheetConfig } from './cic-fields';
import {
  CIC_CODE_GROUPS,
  CIC_LABEL_WIDTH,
  CIC_POPUP_WIDTH,
  cicFieldLabel,
  cicGroupTitle,
  cicText,
  toCicValues,
  visibleSections,
} from './cic-utils';
import { useCicRow } from './use-cic-data';

// CIC Data Details (VPA040100P03): the Integrated Form items of one debt / collateral asset, read only, in the same
// order as the register popup. Only the area of the row's Customer Type / Collateral Type Code is shown.
// Personal data is shown in clear; the server audits the read.

interface CicRecordDetailModalProps {
  config: CicSheetConfig;
  id: number;
  canWrite: boolean;
  /** [Edit]: opens the register/edit popup in edit mode. */
  onEdit: (row: CicRow) => void;
  onClose: () => void;
}

export default function CicRecordDetailModal({
  config,
  id,
  canWrite,
  onEdit,
  onClose,
}: CicRecordDetailModalProps) {
  const { t } = useTranslation();
  const { data: row, error, isFetching, refetch } = useCicRow(config.sheet, id);
  const codes = useCodeGroups(CIC_CODE_GROUPS);

  return (
    <SysFormModal
      open
      title={t('npl.cic.detailTitle')}
      width={CIC_POPUP_WIDTH}
      submitText={t('npl.common.edit')}
      cancelText={t('npl.common.close')}
      submitDisabled={!row || isFetching}
      onSubmit={canWrite ? () => row && onEdit(row) : undefined}
      onCancel={onClose}
    >
      {!row && error && <PanelLoadError error={error} onRetry={() => void refetch()} />}
      {row &&
        visibleSections(config, toCicValues(config, row)).map((section) => (
          <SysFormSection key={section.title} title={cicGroupTitle(section.title)}>
            <SysFieldGrid labelWidth={CIC_LABEL_WIDTH}>
              {section.fields.map((key) => {
                const field = config.fields[key];
                return (
                  <SysField key={key} label={cicFieldLabel(key, field)}>
                    {cicText(row, key, field, codes)}
                  </SysField>
                );
              })}
              {/* Odd item count: the design closes the row with an empty label | value pair. */}
              {section.fields.length % 2 === 1 && <SysField label="">{null}</SysField>}
            </SysFieldGrid>
          </SysFormSection>
        ))}
      <FullscreenLoading spinning={isFetching} />
    </SysFormModal>
  );
}
