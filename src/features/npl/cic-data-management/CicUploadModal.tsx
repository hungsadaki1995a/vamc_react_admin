import { useState } from 'react';
import { SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { useNotify } from '@/hooks/use-notify';
import { errorMessage } from '@/utils/system-utils';
import ExcelFileField from '../_shared/ExcelFileField';
import { useUploadCicFile } from './use-cic-data';

// Upload File (VPA040100P01): one original Excel (.xlsx) received from CIC, as is. The file content is not checked
// here: the batch validates it and converts it into the Integrated Form.

export default function CicUploadModal({ onClose }: { onClose: () => void }) {
  const { toast } = useNotify();
  const [file, setFile] = useState<File | null>(null);
  const upload = useUploadCicFile();

  const handleRegister = async () => {
    if (!file) return;
    try {
      await upload.mutateAsync(file);
      onClose();
      toast.success(SYS_MESSAGES.registered);
    } catch (error) {
      toast.error(errorMessage(error));
    }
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
      submitting={upload.isPending}
      onSubmit={() => void handleRegister()}
      onCancel={onClose}
    >
      <ExcelFileField
        file={file}
        fileType="CIC Template (.xlsx)"
        hint="1 Excel file (.xlsx) received from CIC"
        disabled={upload.isPending}
        onPick={setFile}
      />
    </SysFormModal>
  );
}
