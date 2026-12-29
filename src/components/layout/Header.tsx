import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dropdown } from 'antd';
import { KeyOutlined, MenuOutlined, UserOutlined } from '@ant-design/icons';
import { useMenuStore } from '@/stores/menu-store';
import vamcLogo from '@/assets/vamc-logo-login.png';
import { userCircleFill } from '@/assets/images';
import LanguageSelector from '@/components/common/LanguageSelector';
import ChangePasswordModal from '@/features/auth/change-password-modal/ChangePasswordModal';
import { useAuthStore } from '@/stores/auth-store';
import styles from './header.module.scss';

export default function Header() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const requirePasswordChange = useAuthStore((s) => s.requirePasswordChange);
  const setRequirePasswordChange = useAuthStore((s) => s.setRequirePasswordChange);
  const toggleSidebar = useMenuStore((s) => s.toggleSidebar);

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [changePwdOpen, setChangePwdOpen] = useState(false);

  const displayName = user?.usrNm ?? 'admin';
  const jobTitle = user?.jbpsNm?.trim() || '';
  const isModalOpen = changePwdOpen || requirePasswordChange;

  const accountDropdown = (
    <div className={styles.accountMenu}>
      <div className={styles.accountInfo}>
        <span className={styles.accountName}>{displayName}</span>
        {jobTitle && <span className={styles.accountTitle}>{jobTitle}</span>}
      </div>
      <button
        type="button"
        className={styles.accountAction}
        onClick={() => {
          setDropdownOpen(false);
          setChangePwdOpen(true);
        }}
      >
        <KeyOutlined />
        <span>{t('auth.findPassword.changePassword', 'Change Password')}</span>
      </button>
    </div>
  );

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
        <img src={vamcLogo} alt="VAMC" className="w-[42px] h-3 object-contain shrink-0" />
        <span className="app-header-title typo-h4-semibold text-text-primary whitespace-nowrap">
          VAMC NPL Admin System
        </span>
      </div>

      <div className="flex items-center gap-4 h-7 shrink-0">
        <LanguageSelector />

        <Dropdown
          trigger={['click']}
          open={dropdownOpen}
          onOpenChange={setDropdownOpen}
          popupRender={() => accountDropdown}
          placement="bottomRight"
        >
          <button type="button" className={styles.accountTrigger} aria-label={displayName}>
            {userCircleFill ? (
              <img src={userCircleFill} alt="" aria-hidden="true" className="w-6 h-6 shrink-0" />
            ) : (
              <UserOutlined className="text-text-tertiary" />
            )}
            <span className="app-header-user-name typo-b2-semibold text-text-tertiary whitespace-nowrap">
              {displayName}
            </span>
          </button>
        </Dropdown>
      </div>

      <ChangePasswordModal
        open={isModalOpen}
        forced={requirePasswordChange}
        onClose={() => setChangePwdOpen(false)}
        onSuccess={() => {
          setChangePwdOpen(false);
          setRequirePasswordChange(false);
        }}
      />
    </header>
  );
}
