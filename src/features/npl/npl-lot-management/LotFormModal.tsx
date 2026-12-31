import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import TextArea from '@/components/inputs/TextArea';
import TextInput from '@/components/inputs/TextInput';
import { SysField, SysFieldGrid, SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { useNotify } from '@/hooks/use-notify';
import { apiErrorCode, apiValidationErrors, errorMessage } from '@/utils/system-utils';
import type { NplLotDetail } from '@/api/npl/npl-api';
import { moneyError } from '../_shared/numeric-validation';
import AmountInput from '../npl-management/AmountInput';
import { useSaveNplLot } from './use-npl-lots';
import styles from './npl-lot-management.module.scss';

// Register / Edit NPL LOT (VPA040500P01). Its NPLs are managed on the right of the list screen.

const DUPLICATE_NAME = 'LOT009';

interface LotFormModalProps {
  /** Edit mode; omitted = register mode. */
  lot?: NplLotDetail;
  onClose: () => void;
}

export default function LotFormModal({ lot, onClose }: LotFormModalProps) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const save = useSaveNplLot();
  const [name, setName] = useState(lot?.bndLotNm ?? '');
  const [price, setPrice] = useState(lot?.prpDspslPrc == null ? '' : String(lot.prpDspslPrc));
  const [description, setDescription] = useState(lot?.bndLotExpln ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const currency = lot?.crncCd || 'VND';
  const priceError = moneyError(price, currency);
  const clearError = (key: string) => setErrors((current) => ({ ...current, [key]: '' }));

  const handleSubmit = async () => {
    const bndLotNm = name.trim();
    if (!bndLotNm) {
      setErrors({ bndLotNm: t('messages.npl.cicRequired', { item: 'LOT Name' }) });
      return;
    }
    if (priceError) return;
    try {
      await save.mutateAsync({
        bndLotId: lot?.bndLotId,
        request: {
          bndLotNm,
          bndLotExpln: description.trim() || null,
          prpDspslPrc: price ? Number(price) : null,
        },
      });
      onClose();
      toast.success(lot ? SYS_MESSAGES.updated : SYS_MESSAGES.registered);
    } catch (error) {
      if (apiErrorCode(error) === DUPLICATE_NAME) {
        setErrors({ bndLotNm: errorMessage(error) });
        return;
      }
      setErrors(apiValidationErrors(error) ?? {});
      toast.error(errorMessage(error));
    }
  };

  return (
    <SysFormModal
      open
      width={600}
      title={lot ? 'Edit NPL LOT' : 'Register NPL LOT'}
      submitText={lot ? 'Edit' : 'Register'}
      submitting={save.isPending}
      onSubmit={() => void handleSubmit()}
      onCancel={onClose}
    >
      <SysFieldGrid columns={1} labelWidth={110}>
        <SysField label="LOT Code">
          <TextInput value={lot ? lot.bndLotNo || '-' : 'Auto-generated'} disabled />
        </SysField>
        <SysField label="LOT Name" required error={errors.bndLotNm}>
          <TextInput
            value={name}
            maxLength={200}
            onChange={(e) => {
              setName(e.target.value);
              clearError('bndLotNm');
            }}
          />
        </SysField>
        <SysField label="Proposed Sale Price (LOT)" error={priceError ?? errors.prpDspslPrc}>
          <AmountInput
            value={price}
            currency={currency}
            invalid={Boolean(priceError)}
            placeholder=""
            onChange={(value) => {
              setPrice(value);
              clearError('prpDspslPrc');
            }}
          />
        </SysField>
        <SysField label="Description" error={errors.bndLotExpln}>
          <TextArea
            className={styles.description}
            value={description}
            maxLength={2000}
            autoSize={{ minRows: 1, maxRows: 8 }}
            onChange={(e) => {
              setDescription(e.target.value);
              clearError('bndLotExpln');
            }}
          />
        </SysField>
      </SysFieldGrid>
    </SysFormModal>
  );
}
