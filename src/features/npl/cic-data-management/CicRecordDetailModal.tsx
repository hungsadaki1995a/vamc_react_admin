import { SysField, SysFieldGrid, SysFormModal, SysFormSection } from '@/components/common/sys-ui/SysFormUi';
import type { CicRecord, CicSheetConfig } from './cic-fields';
import { CIC_LABEL_WIDTH, CIC_POPUP_WIDTH, orDash, visibleSections } from './cic-utils';

// CIC Data Details (VPA040100P03): the Integrated Form items of one debt / collateral asset, read only, in the same
// order as the register popup. Only the area of the record's Customer Type / Collateral Type Code is shown.

interface CicRecordDetailModalProps {
  config: CicSheetConfig;
  record: CicRecord;
  canWrite: boolean;
  /** [Edit]: opens the register/edit popup in edit mode. */
  onEdit: () => void;
  onClose: () => void;
}

export default function CicRecordDetailModal({ config, record, canWrite, onEdit, onClose }: CicRecordDetailModalProps) {
  return (
    <SysFormModal
      open
      title="CIC Data Details"
      width={CIC_POPUP_WIDTH}
      submitText="Edit"
      cancelText="Close"
      onSubmit={canWrite ? onEdit : undefined}
      onCancel={onClose}
    >
      {visibleSections(config, record.values).map((section) => (
        <SysFormSection key={section.title} title={section.title}>
          <SysFieldGrid labelWidth={CIC_LABEL_WIDTH}>
            {section.fields.map((key) => {
              const field = config.fields[key];
              return (
                <SysField key={key} label={field.formLabel ?? field.label}>
                  {key === 'no' ? record.no : orDash(record.values[key])}
                </SysField>
              );
            })}
            {/* Odd item count: the design closes the row with an empty label | value pair. */}
            {section.fields.length % 2 === 1 && (
              <SysField label="">{null}</SysField>
            )}
          </SysFieldGrid>
        </SysFormSection>
      ))}
    </SysFormModal>
  );
}
