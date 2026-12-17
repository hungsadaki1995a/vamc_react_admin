import { useState } from 'react';
import dayjs from 'dayjs';
import { SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { useAuthStore } from '@/stores/auth-store';
import ExcelFileField from '../_shared/ExcelFileField';
import type { BulkUpload } from './cic-mock-data';

// Upload File (VPA040100P01): one original Excel (.xlsx) received from CIC, as is. The file content is not checked
// here: the batch validates it and converts it into the Integrated Form.

interface CicUploadModalProps {
  onClose: () => void;
  /** No API yet: the file is added to the list as Not Run. */
  onRegistered: (upload: BulkUpload) => void;
}

export default function CicUploadModal({ onClose, onRegistered }: CicUploadModalProps) {
  const userId = useAuthStore((s) => s.user?.usrId);
  const [file, setFile] = useState<File | null>(null);

  const handleRegister = () => {
    if (!file) return;
    onRegistered({
      id: `upload-${Date.now()}`,
      uploadedAt: dayjs().toISOString(),
      fileName: file.name,
      result: 'NOT_RUN',
      uploadedBy: userId ?? '-',
    });
  };

  return (
    <SysFormModal
      open
      title="Upload File"
      heading={false}
      width={1000}
      submitText="Register"
      cancelText="Close"
      submitDisabled={!file}
      onSubmit={handleRegister}
      onCancel={onClose}
    >
      <ExcelFileField
        file={file}
        fileType="CIC Template (.xlsx)"
        hint="1 Excel file (.xlsx) received from CIC"
        onPick={setFile}
      />
    </SysFormModal>
  );
}
