import { useTranslation } from 'react-i18next';
import { MenuOutlined, UserOutlined } from '@ant-design/icons';
import { useMenuStore } from '@/stores/menu-store';
import vamcLogo from '@/assets/vamc-logo-login.png';
import { userCircleFill } from '@/assets/images';
import LanguageSelector from '@/components/common/LanguageSelector';
import { useAuthStore } from '@/stores/auth-store';

export default function Header() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const toggleSidebar = useMenuStore((s) => s.toggleSidebar);

  return (
    <header className="app-header">
      <div className="flex items-center gap-4 min-w-0">
        {/* Phone only (CSS): opens the rail + menu drawer. */}
        <button
          type="button"
          className="app-header-menu-btn"
          onClick={toggleSidebar}
          aria-label={t('common.expandMenu')}
        >
          <MenuOutlined />
        </button>
        <img
          src={vamcLogo}
          alt="VAMC"
          className="w-[42px] h-3 object-contain shrink-0"
        />
        <span className="app-header-title typo-h4-semibold text-text-primary whitespace-nowrap">
          VAMC NPL Admin System
        </span>
      </div>

      <div className="flex items-center gap-4 h-7 shrink-0">
        <LanguageSelector />

        <div className="flex items-center gap-1.5">
          {userCircleFill ? (
            <img
              src={userCircleFill}
              alt=""
              aria-hidden="true"
              className="w-6 h-6 shrink-0"
            />
          ) : (
            <UserOutlined className="text-text-tertiary" />
          )}
          <span className="app-header-user-name typo-b2-semibold text-text-tertiary whitespace-nowrap">
            {user?.usrNm ?? 'admin'}
          </span>
        </div>
      </div>
    </header>
  );
}
