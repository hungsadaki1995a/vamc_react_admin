import { useState, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Form, Upload } from 'antd';
import type { FormInstance } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { aiEditSpark, fileX, paperclip, search } from '@/assets/images';
import ActionButton from '@/components/common/actions/ActionButton';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import AppTooltip from '@/components/common/tooltip/AppTooltip';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import AppRadio from '@/components/inputs/AppRadio';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { MEMBER_FEE_ERRORS } from '@/api/member/member-fee-api';
import { MEMBER_JOIN_OFFICER_STEP } from '@/api/member/member-approval-api';
import type {
  CreateMemberRequest,
  UpdateMemberRequest,
  MemberAttachmentDto,
  MemberDetailResponse,
} from '@/api/generated/types.gen';
import { useNotify } from '@/hooks/use-notify';
import { apiErrorCode, errorMessage } from '@/utils/system-utils';
import { buildFeeHistoryRows, nextPeriodStart } from './member-fee-history';
import StaffSearchModal from './StaffSearchModal';
import type { StaffOption } from './StaffSearchModal';
import {
  useMemberFeePayments,
  useRegisterMembershipPayment,
  useTerminateMembership,
} from './use-member-fee';
import { useAssignMemberOfficer, useMemberApprovalCandidates } from './use-member-approval';
import type { MemberItem, MemberType, MemberGrade, MemberStatus } from './member.types';
import {
  useMemberDetail,
  useCreateMember,
  useUpdateMember,
  useActiveProvinces,
  useActiveDistricts,
  useUploadMemberDocument,
  useRemoveMemberDocument,
  useOpenAttachment,
} from './use-members';
import type { MemberDocumentSlot, MemberDocumentType } from './use-members';
import styles from './member-detail-modal.module.scss';

export interface MemberFormModalProps {
  visible: boolean;
  mode?: 'register' | 'edit';
  member?: MemberItem | null;
  onClose: () => void;
  onSuccess?: () => void;
}

interface UploadedFileItem {
  /** Group id of a stored attachment, or the file id of an upload of this session. */
  fileUnqId: string;
  fileNm: string;
  url?: string;
  /** Set for a file uploaded in this session: the slot it was stored in. */
  slot?: MemberDocumentSlot;
}

type DocumentSection = 'id' | 'corp' | 'agent' | 'poa';

/** BIZ_LICENSE and POA take several files; the ID slots take one each. */
const MAX_FILES_PER_MULTI_SLOT = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'pdf'];
/** Stable empty list while the officer candidates load. */
const NO_OFFICERS: StaffOption[] = [];

const ID_CARD_RADIO_OPTIONS = [
  { label: 'CCCD', value: 'CCCD' },
  { label: 'CMND', value: 'CMND' },
  { label: 'Passport', value: 'PSPT' },
];

const LEGAL_DOC_RADIO_OPTIONS = [
  { label: 'Business Registration Certificate', value: 'B' },
  { label: 'Investment Registration Certificate', value: 'I' },
];

/**
 * Slot of the next upload of a section, or null when the section is full.
 * An ID document is either a passport (one file) or a card with a front and a back.
 */
function nextDocumentSlot(
  section: DocumentSection,
  files: UploadedFileItem[],
  passport: boolean,
): MemberDocumentSlot | null {
  const used = files.map((f) => f.slot);
  if (section === 'corp' || section === 'poa') {
    const slot: MemberDocumentSlot = section === 'corp' ? 'BIZ_LICENSE' : 'POA';
    return used.filter((u) => u === slot).length < MAX_FILES_PER_MULTI_SLOT ? slot : null;
  }
  const [front, back, pass]: MemberDocumentSlot[] =
    section === 'id'
      ? ['ID_FRONT', 'ID_BACK', 'PASSPORT']
      : ['AUTH_REP_ID_FRONT', 'AUTH_REP_ID_BACK', 'AUTH_REP_PASSPORT'];
  if (passport) return pass;
  if (!used.includes(front)) return front;
  if (!used.includes(back)) return back;
  return null;
}

/** Attachments of the request: only files uploaded in this session, a card side sent as FRONT / BACK. */
function toDocumentAttachments(files: UploadedFileItem[]): { fileId: string; side?: string }[] {
  return files
    .filter((f) => f.slot)
    .map((f) => ({
      fileId: f.fileUnqId,
      ...(f.slot?.endsWith('_FRONT')
        ? { side: 'FRONT' }
        : f.slot?.endsWith('_BACK')
          ? { side: 'BACK' }
          : {}),
    }));
}

function parseDateValue(val?: string): dayjs.Dayjs | null {
  if (!val || val === '-') return null;
  const parsed = dayjs(val, ['DD-MM-YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD']);
  return parsed.isValid() ? parsed : null;
}

function formatCapitalVnd(val?: string | number): string {
  const digits = String(val ?? '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function parseCapitalNumber(val?: string): number | undefined {
  const digits = String(val ?? '').replace(/\D/g, '');
  return digits ? Number(digits) : undefined;
}

function formatDeadline(val?: string): { text: string; isDanger: boolean } {
  const d = parseDateValue(val);
  if (!d) return { text: '-', isDanger: false };
  const diffDays = d.startOf('day').diff(dayjs().startOf('day'), 'day');
  const label = diffDays >= 0 ? `D-${diffDays}` : `D+${Math.abs(diffDays)}`;
  return { text: `${d.format('DD-MM-YYYY')} (${label})`, isDanger: diffDays <= 3 };
}

function mapAttachmentList(files?: MemberAttachmentDto[]): UploadedFileItem[] {
  return (files ?? [])
    .filter((f) => Boolean(f.fileUnqId || f.fileNm))
    .map((f) => ({
      fileUnqId: f.fileUnqId || '',
      fileNm: f.fileNm || 'Document',
      url: f.previewUrl || f.downloadUrl,
    }));
}

/** "Name (EMP0000001)"; empty when no officer is assigned. */
function formatOfficer(name?: string, empNo?: string) {
  if (!empNo) return '';
  return name ? `${name} (${empNo})` : empNo;
}

/** Shared 6-column grid so label/value borders align across every section table (Figma 1:2420). */
function DetailTableColGroup() {
  return (
    <colgroup>
      <col className={styles.labelCol} />
      <col />
      <col className={styles.labelCol} />
      <col />
      <col className={styles.labelCol} />
      <col />
    </colgroup>
  );
}

interface StaffPickerInputProps {
  value?: string;
  displayValue: string;
  placeholder: string;
  disabled?: boolean;
  onOpen: () => void;
}

/** Read-only clickable input bound to Form.Item so AntD validation status highlights properly. */
function StaffPickerInput({
  displayValue,
  placeholder,
  disabled = false,
  onOpen,
}: StaffPickerInputProps) {
  return (
    <TextInput
      readOnly
      disabled={disabled}
      placeholder={placeholder}
      value={displayValue}
      className={styles.pickerInput}
      onClick={() => {
        if (!disabled) onOpen();
      }}
      suffix={<img src={search} alt="" width={16} height={16} className={styles.pickerIcon} />}
    />
  );
}

interface AddressFieldsProps {
  form: FormInstance;
  prefix: string;
  disabled?: boolean;
  optional?: boolean;
}

function CascadedAddressRows({
  form,
  prefix,
  disabled = false,
  optional = false,
}: AddressFieldsProps) {
  const { t } = useTranslation();
  const provinceCode = Form.useWatch([prefix, 'mctpvCd'], form) as string | undefined;
  const districtCode = Form.useWatch([prefix, 'distCd'], form) as string | undefined;
  const detailAddr = Form.useWatch([prefix, 'daddr'], form) as string | undefined;

  const { data: provinces = [], isLoading: loadingProv } = useActiveProvinces(true);
  const { data: districts = [], isLoading: loadingDist } = useActiveDistricts(provinceCode);

  const anyPartial = optional && Boolean(provinceCode || districtCode || detailAddr?.trim());
  const isRequired = !optional || anyPartial;

  return (
    <>
      <tr>
        <td className={styles.labelCell}>
          Province / City{isRequired && <span className={styles.requiredMark}>*</span>}
        </td>
        <td className={styles.valueCell}>
          <Form.Item
            name={[prefix, 'mctpvCd']}
            className={styles.formItemCompact}
            rules={
              isRequired
                ? [{ required: true, message: t('messages.member.form.provinceRequired') }]
                : []
            }
          >
            <AppSelect
              showSearch
              allowClear
              disabled={disabled}
              loading={loadingProv}
              placeholder="Select province / city"
              optionFilterProp="label"
              onChange={() => form.setFieldValue([prefix, 'distCd'], undefined)}
              options={provinces.map((p) => ({
                value: p.mctpvCd,
                label: p.mctpvNm || p.mctpvCd,
              }))}
            />
          </Form.Item>
        </td>
        <td className={styles.labelCell}>
          District{isRequired && <span className={styles.requiredMark}>*</span>}
        </td>
        <td className={styles.valueCell} colSpan={3}>
          <Form.Item
            name={[prefix, 'distCd']}
            className={styles.formItemCompact}
            rules={
              isRequired
                ? [{ required: true, message: t('messages.member.form.districtRequired') }]
                : []
            }
          >
            <AppSelect
              showSearch
              allowClear
              disabled={disabled || !provinceCode}
              loading={loadingDist}
              placeholder="Select district"
              optionFilterProp="label"
              options={districts.map((d) => ({
                value: d.distCd,
                label: d.distNm || d.distCd,
              }))}
            />
          </Form.Item>
        </td>
      </tr>
      <tr>
        <td className={styles.labelCell}>
          Detailed Address{isRequired && <span className={styles.requiredMark}>*</span>}
        </td>
        <td className={styles.valueCell} colSpan={5}>
          <Form.Item
            name={[prefix, 'daddr']}
            className={styles.formItemCompact}
            rules={
              isRequired
                ? [{ required: true, message: t('messages.member.form.detailAddressRequired') }]
                : []
            }
          >
            <TextInput
              disabled={disabled}
              placeholder="Ward, street name, building, house number"
            />
          </Form.Item>
        </td>
      </tr>
    </>
  );
}

interface AttachmentSectionProps {
  files: UploadedFileItem[];
  disabled?: boolean;
  uploading?: boolean;
  onUpload: (file: File) => void;
  onRemove: (idx: number) => void;
  onOpen: (url: string) => void;
}

/** Standalone Attachments sub-section with header bar and dashed dropzone (Figma 1:2689). */
function AttachmentSection({
  files,
  disabled = false,
  uploading = false,
  onUpload,
  onRemove,
  onOpen,
}: AttachmentSectionProps) {
  const { t } = useTranslation();
  return (
    <div className={styles.attachmentSection}>
      <div className={styles.attachmentSectionHeader}>
        <div className={styles.attachmentHeaderLeft}>
          <span className={styles.subSectionTitle}>Attachments</span>
          <span className={styles.attachmentDivider} aria-hidden="true" />
          <span className={styles.attachmentTotal}>
            Total <strong>{files.length}</strong>
          </span>
        </div>
        {!disabled && (
          <Upload
            showUploadList={false}
            accept=".jpg,.jpeg,.png,.pdf"
            beforeUpload={(file) => {
              onUpload(file);
              return false;
            }}
          >
            <ActionButton
              intent="quaternary"
              appearance="outlined"
              className={styles.statusActionBtn}
              loading={uploading}
            >
              Upload File
            </ActionButton>
          </Upload>
        )}
      </div>

      <div className={styles.attachmentDropzone}>
        {files.length > 0 ? (
          <div className={styles.attachmentsList}>
            {files.map((f, idx) => (
              <div key={`${f.fileUnqId}-${idx}`} className={styles.attachmentFileRow}>
                <a
                  href={f.url || '#'}
                  className={styles.attachmentItem}
                  onClick={(e) => {
                    e.preventDefault();
                    if (f.url) onOpen(f.url);
                  }}
                >
                  <img
                    src={paperclip}
                    alt=""
                    width={16}
                    height={16}
                    className={styles.attachmentIcon}
                  />
                  <span>{f.fileNm}</span>
                </a>
                {!disabled && (
                  <button
                    type="button"
                    aria-label={`Remove ${f.fileNm}`}
                    className={styles.attachmentRemoveBtn}
                    onClick={() => onRemove(idx)}
                  >
                    <DeleteOutlined />
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className={styles.attachmentEmpty}>
            <img src={fileX} alt="" width={36} height={36} />
            <span className={styles.attachmentEmptyText}>
              {t('messages.member.form.noFilesAttached')}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function buildInitialFormState(
  isEdit: boolean,
  apiDetail: MemberDetailResponse | null | undefined,
  member: MemberItem | null,
) {
  if (!isEdit || !apiDetail || !member) {
    return {
      initialValues: {
        memberType: 'General',
        memberGrade: 'Temporary',
        status: 'Pending Approval',
        termsAgreementDate: dayjs(),
        phoneCountry: '+84',
        idCardType: 'CCCD',
        nationality: 'VNM',
        foreignerAddressType: 'VN',
        legalDocType: 'B',
        legalRepIdType: 'CCCD',
        agentIdType: 'CCCD',
        selfApplyYn: 'N',
      },
      idFiles: [] as UploadedFileItem[],
      corpFiles: [] as UploadedFileItem[],
      agentFiles: [] as UploadedFileItem[],
      poaFiles: [] as UploadedFileItem[],
    };
  }

  const typeCd = (apiDetail.basic?.mbrTypeCd || apiDetail.mbrTypeCd || '').toUpperCase();
  const mappedType: MemberType =
    typeCd === 'O' ? 'Organization' : typeCd === 'F' ? 'Foreigner' : 'General';
  const grdCd = (apiDetail.basic?.mbrGrdCd || '').toUpperCase();
  const mappedGrade: MemberGrade = grdCd === 'F' ? 'Full' : grdCd === 'G' ? 'General' : 'Temporary';
  const mappedStatus: MemberStatus =
    apiDetail.basic?.acntSttsCd === 'LOCKED' || apiDetail.acntSttsCd === 'LOCKED'
      ? 'Locked'
      : member.status || 'Active';

  const idTypeCode = apiDetail.identity?.uiiSeCd || (mappedType === 'Foreigner' ? 'PSPT' : 'CCCD');
  const isOverseas =
    mappedType === 'Foreigner' &&
    !apiDetail.currentAddress?.mctpvCd &&
    Boolean(apiDetail.permanentAddress?.daddr);

  return {
    initialValues: {
      sgdnMbrCd: apiDetail.basic?.sgdnMbrCd || member.sgdnMemberCode || '',
      memberType: mappedType,
      memberGrade: mappedGrade,
      status: mappedStatus,
      termsAgreementDate:
        parseDateValue(apiDetail.basic?.aplyDt || member.applicationDate) || dayjs(),
      staffInCharge: apiDetail.basic?.officerEmpNo || undefined,
      rejectionReason: apiDetail.basic?.splmntRqstCn || '',
      phoneCountry: apiDetail.account?.intlTelnoNtnNo || '+84',
      phone: (apiDetail.account?.rawTelno || apiDetail.account?.telno || '').replace(/\D/g, ''),
      email: apiDetail.account?.rawEmlAddr || apiDetail.account?.emlAddr || '',
      idCardType: idTypeCode,
      fullName: apiDetail.identity?.fullNm || member.memberName || '',
      dateOfBirth: parseDateValue(apiDetail.identity?.brdt),
      gender: apiDetail.identity?.gndrCd || 'M',
      nationality: mappedType === 'General' ? 'VNM' : apiDetail.identity?.ntnCd || '',
      idNumber: apiDetail.identity?.rawUiiNo || apiDetail.identity?.uiiNo || '',
      issuingAuthority: apiDetail.identity?.uiiIssuInstNm || '',
      issueDate: parseDateValue(apiDetail.identity?.uiiIssuDt),
      expiryDate: parseDateValue(apiDetail.identity?.uiiExpryDt),
      foreignerAddressType: isOverseas ? 'OVERSEAS' : 'VN',
      overseasAddress: isOverseas ? apiDetail.permanentAddress?.daddr || '' : '',
      resAddr: apiDetail.currentAddress || {},
      origAddr: apiDetail.permanentAddress || {},
      companyName: apiDetail.corporate?.orgnzNm || member.companyName || '',
      charterCapital: formatCapitalVnd(apiDetail.corporate?.chrtrCptlAmt),
      legalDocType: apiDetail.corporate?.lglDcmntSeCd || 'B',
      mstNo: apiDetail.corporate?.rawMstNo || apiDetail.corporate?.mstNo || '',
      projectCode: apiDetail.corporate?.orgnzBrno || '',
      corpIssuingAuthority: apiDetail.corporate?.issuInstNm || '',
      corpIssueDate: parseDateValue(apiDetail.corporate?.issuDt),
      corpEffectiveDate: parseDateValue(apiDetail.corporate?.efctDt),
      corpAddr: apiDetail.corporate?.headOfficeAddress || {},
      legalRepName: apiDetail.legalRepresentative?.fullNm || '',
      legalRepPosition: apiDetail.legalRepresentative?.jbpsNm || '',
      legalRepIdType: apiDetail.legalRepresentative?.uiiSeCd || 'CCCD',
      legalRepIdNumber:
        apiDetail.legalRepresentative?.rawUiiNo || apiDetail.legalRepresentative?.uiiNo || '',
      legalRepIssuingAuthority: apiDetail.legalRepresentative?.issuInstNm || '',
      legalRepIssueDate: parseDateValue(apiDetail.legalRepresentative?.issuDt),
      legalRepExpiryDate: parseDateValue(apiDetail.legalRepresentative?.expryDt),
      legalRepAddr: apiDetail.legalRepresentative?.address || {},
      selfApplyYn: apiDetail.selfApplyYn === 'Y' ? 'Y' : 'N',
      agentName: apiDetail.authorizedAgent?.fullNm || '',
      agentIdType: apiDetail.authorizedAgent?.uiiSeCd || 'CCCD',
      agentIdNumber: apiDetail.authorizedAgent?.rawUiiNo || apiDetail.authorizedAgent?.uiiNo || '',
      agentIssuingAuthority: apiDetail.authorizedAgent?.issuInstNm || '',
      agentIssueDate: parseDateValue(apiDetail.authorizedAgent?.issuDt),
      agentExpiryDate: parseDateValue(apiDetail.authorizedAgent?.expryDt),
      agentAddr: apiDetail.authorizedAgent?.address || {},
    },
    idFiles: mapAttachmentList(
      apiDetail.identity?.files ||
        apiDetail.files?.filter((f) =>
          ['ID_CARD_FRONT', 'ID_CARD_BACK', 'PASSPORT'].includes((f.docType || '').toUpperCase()),
        ),
    ),
    corpFiles: mapAttachmentList(apiDetail.corporate?.files),
    agentFiles: mapAttachmentList(apiDetail.authorizedAgent?.files),
    poaFiles: mapAttachmentList(
      apiDetail.files?.filter((f) => (f.docType || '').toUpperCase() === 'POWER_OF_ATTORNEY'),
    ),
  };
}

export default function NewMemberModal({
  visible,
  mode = 'register',
  member = null,
  onClose,
  onSuccess,
}: MemberFormModalProps) {
  const isEdit = mode === 'edit' && Boolean(member);
  // Edit loads the decrypted values: saving masked phone / ID numbers back would corrupt them
  const { data: apiDetail, isLoading: isLoadingDetail } = useMemberDetail(
    member?.memberCode,
    visible && isEdit,
    true,
  );

  if (!visible) return null;

  return (
    <MemberFormModalContent
      key={`${mode}-${member?.memberCode ?? 'new'}-${apiDetail?.mbrNo ?? 'init'}`}
      visible={visible}
      isEdit={isEdit}
      member={member}
      apiDetail={apiDetail}
      isLoadingDetail={isLoadingDetail}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

function MemberFormModalContent({
  visible,
  isEdit,
  member,
  apiDetail,
  isLoadingDetail,
  onClose,
  onSuccess,
}: {
  visible: boolean;
  isEdit: boolean;
  member: MemberItem | null;
  apiDetail: MemberDetailResponse | null | undefined;
  isLoadingDetail: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const [form] = Form.useForm();
  const initial = buildInitialFormState(isEdit, apiDetail, member);

  const { mutateAsync: createMemberMutate, isPending: isCreating } = useCreateMember();
  const { mutateAsync: updateMemberMutate, isPending: isUpdating } = useUpdateMember();
  const { mutateAsync: uploadDocumentMutate, isPending: isUploading } = useUploadMemberDocument();
  const { mutate: removeDocumentMutate } = useRemoveMemberDocument();
  const { mutate: openAttachmentMutate } = useOpenAttachment();
  // Upload session of this popup (one per member type); its id goes with create / update
  const documentSession = useRef<{ id: string; type: MemberDocumentType } | null>(null);

  // Form watches
  const memberType = (Form.useWatch('memberType', form) as MemberType | undefined) || 'General';
  const memberGrade =
    (Form.useWatch('memberGrade', form) as MemberGrade | undefined) || 'Temporary';
  const statusVal =
    (Form.useWatch('status', form) as MemberStatus | undefined) || 'Pending Approval';
  const staffInChargeVal = Form.useWatch('staffInCharge', form) as string | undefined;
  const idCardType = (Form.useWatch('idCardType', form) as string | undefined) || 'CCCD';
  const legalDocType = (Form.useWatch('legalDocType', form) as string | undefined) || 'B';
  const legalRepIdType = (Form.useWatch('legalRepIdType', form) as string | undefined) || 'CCCD';
  const agentIdType = (Form.useWatch('agentIdType', form) as string | undefined) || 'CCCD';
  const phoneInput = (Form.useWatch('phone', form) as string | undefined) || '';
  const phoneCountry = (Form.useWatch('phoneCountry', form) as string | undefined) || '+84';
  const emailInput = (Form.useWatch('email', form) as string | undefined) || '';
  const sameAsResidence = Boolean(Form.useWatch('sameAsResidence', form));
  const foreignerAddressType =
    (Form.useWatch('foreignerAddressType', form) as 'VN' | 'OVERSEAS' | undefined) || 'VN';
  const selfApplyYn = (Form.useWatch('selfApplyYn', form) as 'Y' | 'N' | undefined) || 'N';

  // Attachments per section
  const [idFiles, setIdFiles] = useState<UploadedFileItem[]>(initial.idFiles);
  const [corpFiles, setCorpFiles] = useState<UploadedFileItem[]>(initial.corpFiles);
  const [agentFiles, setAgentFiles] = useState<UploadedFileItem[]>(initial.agentFiles);
  const [poaFiles, setPoaFiles] = useState<UploadedFileItem[]>(initial.poaFiles);

  // Staff in Charge (2026-11-23): chosen via Staff Search popup (VPA020500P01, Figma 1:6089)
  const currentOfficerEmpNo = apiDetail?.basic?.officerEmpNo || undefined;
  const { data: officerCandidates = NO_OFFICERS, isFetching: isLoadingOfficers } =
    useMemberApprovalCandidates(
      visible ? MEMBER_JOIN_OFFICER_STEP : null,
      apiDetail?.basic?.atrzHstryId ?? null,
    );
  const staffCandidates = useMemo<StaffOption[]>(() => {
    const list: StaffOption[] = [...officerCandidates];
    if (currentOfficerEmpNo && !list.some((o) => o.empNo === currentOfficerEmpNo)) {
      list.unshift({
        empNo: currentOfficerEmpNo,
        empNm: apiDetail?.basic?.officerNm || currentOfficerEmpNo,
      });
    }
    return list;
  }, [officerCandidates, currentOfficerEmpNo, apiDetail?.basic?.officerNm]);

  const [staffPickerOpen, setStaffPickerOpen] = useState(false);
  const [pickedOfficer, setPickedOfficer] = useState<StaffOption | null>(null);
  const assignOfficer = useAssignMemberOfficer();

  const selectedOfficerDisplay = useMemo(() => {
    if (!staffInChargeVal) return '';
    if (pickedOfficer?.empNo === staffInChargeVal) {
      return formatOfficer(pickedOfficer.empNm, pickedOfficer.empNo);
    }
    const found = staffCandidates.find((c) => c.empNo === staffInChargeVal);
    if (found) return formatOfficer(found.empNm, found.empNo);
    if (staffInChargeVal === currentOfficerEmpNo) {
      return formatOfficer(apiDetail?.basic?.officerNm, currentOfficerEmpNo);
    }
    return staffInChargeVal;
  }, [
    staffInChargeVal,
    pickedOfficer,
    staffCandidates,
    currentOfficerEmpNo,
    apiDetail?.basic?.officerNm,
  ]);

  // Membership fee: history from the server; Register Payment & Terminate save immediately
  const feeMbrNo = isEdit && member ? member.memberCode : null;
  const { data: feePayments } = useMemberFeePayments(feeMbrNo);
  const paymentHistory = buildFeeHistoryRows(feePayments, apiDetail?.basic);
  const registerPayment = useRegisterMembershipPayment(feeMbrNo);
  const terminateMembership = useTerminateMembership(feeMbrNo);
  const [terminateModalOpen, setTerminateModalOpen] = useState(false);
  const [payType, setPayType] = useState<'Paid' | 'Exempt'>('Paid');
  const [payStartDate, setPayStartDate] = useState<dayjs.Dayjs | null>(() =>
    nextPeriodStart(buildFeeHistoryRows(undefined, apiDetail?.basic)),
  );
  const [payDate, setPayDate] = useState<dayjs.Dayjs | null>(dayjs());

  const isLockedReadOnly = isEdit && statusVal === 'Locked';
  // Register Payment: active members, and Temporary members in Pending Approval / Supplement Requested (2026-11-23)
  const serverGrdCd = (apiDetail?.basic?.mbrGrdCd || '').toUpperCase();
  const serverSttsCd = (apiDetail?.basic?.mbrSttsCd || apiDetail?.mbrSttsCd || '').toUpperCase();
  const isTemporaryApplicant =
    serverGrdCd === 'T' && (serverSttsCd === 'P' || serverSttsCd === 'U');
  const canRegisterPayment =
    isEdit && !isLockedReadOnly && (serverSttsCd === 'S' || isTemporaryApplicant);
  const registerPaymentDisabledHint = !isEdit
    ? t('messages.member.form.noRegisterHistoryHint')
    : !canRegisterPayment
      ? t('messages.member.form.cannotRegisterPaymentHint')
      : undefined;
  // Effective / reissue date: editable only once the backend stores it (schema/44); otherwise it would be dropped
  const canEditEffectiveDate = isEdit && apiDetail?.corporate?.efctDtEnabled === true;
  const isOrganization = memberType === 'Organization';
  const isForeigner = memberType === 'Foreigner';

  // Sync Place of Origin when Same as Place of Residence is checked
  const resAddrWatch = Form.useWatch('resAddr', form);
  useEffect(() => {
    if (sameAsResidence && resAddrWatch) {
      form.setFieldValue('origAddr', { ...resAddrWatch });
    }
  }, [sameAsResidence, resAddrWatch, form]);

  const sectionFiles: Record<
    DocumentSection,
    [UploadedFileItem[], React.Dispatch<React.SetStateAction<UploadedFileItem[]>>]
  > = {
    id: [idFiles, setIdFiles],
    corp: [corpFiles, setCorpFiles],
    agent: [agentFiles, setAgentFiles],
    poa: [poaFiles, setPoaFiles],
  };

  const currentTypeCd = (): MemberDocumentType => (isOrganization ? 'O' : isForeigner ? 'F' : 'P');

  /** Drops the upload session (member type changed, popup closed without saving). */
  const cancelDocumentSession = () => {
    const session = documentSession.current;
    documentSession.current = null;
    if (session) removeDocumentMutate({ sessionId: session.id });
  };

  /** Closing without saving leaves no upload session behind. */
  const handleClose = () => {
    cancelDocumentSession();
    onClose();
  };

  const handleOpenAttachment = (url: string) => {
    openAttachmentMutate(url, {
      onError: () => toast.error(t('messages.member.form.openFileFailed')),
    });
  };

  const handleRemoveFile = (section: DocumentSection, idx: number) => {
    const [files, setter] = sectionFiles[section];
    const target = files[idx];
    const session = documentSession.current;
    if (target?.slot && session)
      removeDocumentMutate({ sessionId: session.id, fileId: target.fileUnqId });
    setter((prev) => prev.filter((_, i) => i !== idx));
  };

  const validateAndUpload = async (file: File, section: DocumentSection, isOcrTrigger = false) => {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXTENSIONS.includes(ext) || file.size > MAX_FILE_BYTES) {
      toast.error(t('messages.member.form.invalidFile'));
      return;
    }

    const [files, setter] = sectionFiles[section];
    const passport =
      section === 'id' ? isForeigner || idCardType === 'PSPT' : agentIdType === 'PSPT';
    // Stored files of an edited member are replaced by the first new upload, so only new files count
    const slot = nextDocumentSlot(
      section,
      files.filter((f) => f.slot),
      passport,
    );
    if (!slot) {
      toast.error(t('messages.member.form.sectionFilesFull'));
      return;
    }

    const doUpload = async () => {
      try {
        const typeCd = currentTypeCd();
        if (documentSession.current && documentSession.current.type !== typeCd)
          cancelDocumentSession();
        const { regSessionId, uploaded } = await uploadDocumentMutate({
          sessionId: documentSession.current?.id,
          mbrTypeCd: typeCd,
          slot,
          file,
        });
        documentSession.current = { id: regSessionId, type: typeCd };
        setter((prev) => [
          ...prev.filter((f) => f.slot && f.fileUnqId !== uploaded.replacedFileId),
          { fileUnqId: uploaded.fileId, fileNm: file.name, slot },
        ]);
        if (isOcrTrigger) {
          toast.info(t('messages.member.form.ocrUnavailable'));
        }
      } catch {
        toast.error(t('messages.member.form.uploadFailed'));
      }
    };

    if (isEdit && files.some((f) => !f.slot)) {
      dialog.confirm({
        title: t('messages.member.form.replaceDocTitle'),
        content: t('messages.member.form.replaceDocConfirm'),
        onOk: doUpload,
      });
    } else {
      await doUpload();
    }
  };

  const handleMemberTypeChange = (nextType: MemberType) => {
    const prevType = form.getFieldValue('memberType');
    if (prevType === nextType) return;
    dialog.confirm({
      title: t('messages.member.form.changeMemberTypeTitle'),
      content: t('messages.member.form.changeMemberTypeConfirm'),
      onOk: () => {
        form.setFieldsValue({
          memberType: nextType,
          idCardType: nextType === 'Foreigner' ? 'PSPT' : 'CCCD',
          nationality: nextType === 'General' ? 'VNM' : '',
          fullName: undefined,
          dateOfBirth: null,
          idNumber: undefined,
          issuingAuthority: undefined,
          issueDate: null,
          expiryDate: null,
          resAddr: {},
          origAddr: {},
        });
        setIdFiles([]);
        setCorpFiles([]);
        setAgentFiles([]);
        setPoaFiles([]);
        cancelDocumentSession();
      },
    });
  };

  const handleIdCardTypeChange = (nextIdType: string) => {
    if (isForeigner) return;
    dialog.confirm({
      title: t('messages.member.form.changeIdTypeTitle'),
      content: t('messages.member.form.changeIdTypeConfirm'),
      onOk: () => {
        form.setFieldsValue({
          idCardType: nextIdType,
          idNumber: undefined,
          issuingAuthority: undefined,
          issueDate: null,
          expiryDate: null,
        });
        setIdFiles([]);
      },
    });
  };

  const handleSelfApplyChange = (val: 'Y' | 'N') => {
    form.setFieldValue('selfApplyYn', val);
    if (val === 'Y') {
      form.setFieldsValue({
        agentName: form.getFieldValue('legalRepName'),
        agentIdType: form.getFieldValue('legalRepIdType'),
        agentIdNumber: form.getFieldValue('legalRepIdNumber'),
        agentIssuingAuthority: form.getFieldValue('legalRepIssuingAuthority'),
        agentIssueDate: form.getFieldValue('legalRepIssueDate'),
        agentExpiryDate: form.getFieldValue('legalRepExpiryDate'),
        agentAddr: { ...(form.getFieldValue('legalRepAddr') || {}) },
      });
    }
  };

  const handleRegisterPayment = async () => {
    if (!feeMbrNo) return;
    if (!payStartDate) {
      toast.error(t('messages.member.form.payStartDateRequired'));
      return;
    }
    if (payType === 'Paid' && !payDate) {
      toast.error(t('messages.member.form.payDateRequired'));
      return;
    }
    const endD = payStartDate.add(1, 'year').subtract(1, 'day');
    const overlaps = paymentHistory.some((row) => {
      if (row.type === 'Terminated') return false;
      const rStart = dayjs(row.startDate, 'DD-MM-YYYY', true);
      const rEnd = dayjs(row.endDate, 'DD-MM-YYYY', true);
      if (!rStart.isValid() || !rEnd.isValid()) return false;
      return !endD.isBefore(rStart, 'day') && !payStartDate.isAfter(rEnd, 'day');
    });
    if (overlaps) {
      toast.error(t('messages.member.form.periodOverlap'));
      return;
    }
    try {
      await registerPayment.mutateAsync({
        payType: payType === 'Exempt' ? 'EXEMPT' : 'PAID',
        periodStartDate: payStartDate.format('YYYY-MM-DD'),
        paymentDate: payType === 'Exempt' ? undefined : payDate!.format('YYYY-MM-DD'),
      });
      if (isTemporaryApplicant) {
        // A Temporary member stays T and becomes Full once its documents pass
        toast.success(t('messages.member.form.paymentRegisteredTemporary'));
      } else {
        toast.success(t('messages.member.form.paymentRegistered'));
        form.setFieldValue('memberGrade', 'Full');
      }
      setPayStartDate(endD.add(1, 'day'));
      setPayDate(dayjs());
    } catch (err) {
      // The server checks the overlap too (MBR016), e.g. when the history was changed in another tab
      toast.error(
        apiErrorCode(err) === MEMBER_FEE_ERRORS.periodOverlap
          ? t('messages.member.form.periodOverlap')
          : errorMessage(err),
      );
    }
  };

  const handleConfirmTerminate = async () => {
    if (!feeMbrNo) return;
    try {
      await terminateMembership.mutateAsync();
      toast.success(t('messages.member.form.membershipTerminated'));
      form.setFieldValue('memberGrade', 'General');
      setTerminateModalOpen(false);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (isOrganization && poaFiles.length === 0) {
        toast.error(t('messages.member.form.poaRequired'));
        return;
      }

      const typeCd =
        values.memberType === 'Organization' ? 'O' : values.memberType === 'Foreigner' ? 'F' : 'P';

      if (!isEdit) {
        const payload: CreateMemberRequest = {
          mbrTypeCd: typeCd,
          regSessionId: documentSession.current?.id,
          lgnId: values.phone,
          intlTelnoNtnNo: values.phoneCountry || '+84',
          mbrTelno: values.phone,
          mbrEmlAddr: values.email,
          mbrNm: isOrganization ? values.companyName : values.fullName,
          contact: { phoneNumber: values.phone, email: values.email },
          account: { loginId: values.phone },
          ...(isOrganization
            ? {
                mstNo: values.mstNo,
                orgnzBrno: values.projectCode,
                mctpvCd: values.corpAddr?.mctpvCd,
                distCd: values.corpAddr?.distCd,
                mbrDaddr1: values.corpAddr?.daddr,
                organization: {
                  organizationName: values.companyName,
                  registeredCapital: parseCapitalNumber(values.charterCapital),
                  capitalCurrency: 'VND',
                  businessAddress: {
                    provinceCode: values.corpAddr?.mctpvCd,
                    wardCode: values.corpAddr?.distCd,
                    addressLine: values.corpAddr?.daddr,
                  },
                  registrationDocument: {
                    documentType: values.legalDocType,
                    taxNumber: values.mstNo,
                    registrationNumber: values.projectCode,
                    registrationPlace: values.corpIssuingAuthority,
                    issueDate: values.corpIssueDate?.format('YYYY-MM-DD'),
                    attachments: toDocumentAttachments(corpFiles),
                  },
                  authorizationDocument: { attachments: toDocumentAttachments(poaFiles) },
                  legalRepresentative: {
                    fullName: values.legalRepName,
                    position: values.legalRepPosition,
                    identityDocument: {
                      documentType: values.legalRepIdType,
                      documentNumber: values.legalRepIdNumber,
                      issuePlace: values.legalRepIssuingAuthority,
                      issueDate: values.legalRepIssueDate?.format('YYYY-MM-DD'),
                      expiryDate: values.legalRepExpiryDate?.format('YYYY-MM-DD'),
                    },
                    address: {
                      provinceCode: values.legalRepAddr?.mctpvCd,
                      wardCode: values.legalRepAddr?.distCd,
                      addressLine: values.legalRepAddr?.daddr,
                    },
                  },
                  representativeMode: values.selfApplyYn === 'Y' ? 'LEGAL_REP' : 'AUTHORIZED',
                  authorizedRepresentative: {
                    fullName: values.agentName,
                    identityDocument: {
                      documentType: values.agentIdType,
                      documentNumber: values.agentIdNumber,
                      issuePlace: values.agentIssuingAuthority,
                      issueDate: values.agentIssueDate?.format('YYYY-MM-DD'),
                      expiryDate: values.agentExpiryDate?.format('YYYY-MM-DD'),
                      attachments: toDocumentAttachments(agentFiles),
                    },
                  },
                },
              }
            : {
                ntnCd: isForeigner ? values.nationality : 'VNM',
                uiiSeCd: values.idCardType,
                cccdNo: values.idCardType === 'CCCD' ? values.idNumber : undefined,
                ppNo: values.idCardType === 'PSPT' ? values.idNumber : undefined,
                brdt: values.dateOfBirth?.format('DDMMYYYY'),
                mctpvCd: values.resAddr?.mctpvCd || values.origAddr?.mctpvCd,
                distCd: values.resAddr?.distCd || values.origAddr?.distCd,
                mbrDaddr1:
                  foreignerAddressType === 'OVERSEAS'
                    ? values.overseasAddress
                    : values.resAddr?.daddr || values.origAddr?.daddr,
                individual: {
                  fullName: values.fullName,
                  dateOfBirth: values.dateOfBirth?.format('YYYY-MM-DD'),
                  gender: values.gender,
                  nationalityCode: isForeigner ? values.nationality : 'VNM',
                  identityDocument: {
                    documentType: values.idCardType,
                    documentNumber: values.idNumber,
                    issuePlace: values.issuingAuthority,
                    issueDate: values.issueDate?.format('YYYY-MM-DD'),
                    expiryDate: values.expiryDate?.format('YYYY-MM-DD'),
                    attachments: toDocumentAttachments(idFiles),
                  },
                },
              }),
        };
        const created = await createMemberMutate(payload);
        documentSession.current = null;
        toast.success(
          t('messages.member.form.memberRegistered', {
            name: values.fullName || values.companyName,
          }),
        );
        // Not received yet: the server receives the application and hands it to the officer at once
        if (created?.mbrNo && values.staffInCharge)
          await saveOfficer(created.mbrNo, values.staffInCharge);
      } else if (member) {
        // Files uploaded in this popup replace the stored document; they are sent with the session.
        // `regSessionId` is not in the generated types yet (regenerate with `pnpm api:generate`).
        const hasNewFiles = [idFiles, corpFiles, agentFiles, poaFiles].some((list) =>
          list.some((f) => f.slot),
        );
        const storedId = (list: UploadedFileItem[], idx = 0) =>
          list[idx]?.slot ? undefined : list[idx]?.fileUnqId;
        const payload: UpdateMemberRequest & { regSessionId?: string } = {
          regSessionId: hasNewFiles ? documentSession.current?.id : undefined,
          mbrNm: isOrganization ? values.companyName : values.fullName,
          intlTelnoNtnNo: values.phoneCountry || '+84',
          mbrTelno: values.phone,
          mbrEmlAddr: values.email,
          ...(isOrganization
            ? {
                orgnzNm: values.companyName,
                rgstCptl: parseCapitalNumber(values.charterCapital),
                chrtrCptlCrncCd: 'VND',
                lglDcmntSeCd: values.legalDocType,
                mstNo: values.mstNo,
                orgnzBrno: values.projectCode,
                lglDcmntIssuInstNm: values.corpIssuingAuthority,
                lglDcmntIssuDmy: values.corpIssueDate?.format('DDMMYYYY'),
                // Empty string clears the stored date; sent only where the column exists (schema/44)
                ...(canEditEffectiveDate
                  ? { lglDcmntEfctDmy: values.corpEffectiveDate?.format('DDMMYYYY') ?? '' }
                  : {}),
                mctpvCd: values.corpAddr?.mctpvCd,
                distCd: values.corpAddr?.distCd,
                mbrDaddr1: values.corpAddr?.daddr,
                rprsvNm: values.legalRepName,
                rprsvJbpsNm: values.legalRepPosition,
                rprsvUiiSeCd: values.legalRepIdType,
                rprsvUiiNo: values.legalRepIdNumber,
                rprsvUiiIssuInstNm: values.legalRepIssuingAuthority,
                rprsvUiiIssuDmy: values.legalRepIssueDate?.format('DDMMYYYY'),
                rprsvUiiExprDmy: values.legalRepExpiryDate?.format('DDMMYYYY'),
                rprsvMctpvCd: values.legalRepAddr?.mctpvCd,
                rprsvDistCd: values.legalRepAddr?.distCd,
                rprsvDaddr: values.legalRepAddr?.daddr,
                mndtrNm: values.agentName,
                dlgtUiiSeCd: values.agentIdType,
                dlgtUiiNo: values.agentIdNumber,
                dlgtUiiIssuInstNm: values.agentIssuingAuthority,
                dlgtUiiIssuDmy: values.agentIssueDate?.format('DDMMYYYY'),
                dlgtMctpvCd: values.agentAddr?.mctpvCd,
                dlgtDistCd: values.agentAddr?.distCd,
                dlgtDaddr: values.agentAddr?.daddr,
                evdncAtchFile: storedId(corpFiles),
                dlgtEvdncAtchFile: storedId(agentFiles),
                dlgtAtchFileId: storedId(poaFiles),
                ...(hasNewFiles
                  ? {
                      organization: {
                        registrationDocument: { attachments: toDocumentAttachments(corpFiles) },
                        authorizationDocument: { attachments: toDocumentAttachments(poaFiles) },
                        representativeMode: values.selfApplyYn === 'Y' ? 'LEGAL_REP' : 'AUTHORIZED',
                        authorizedRepresentative: {
                          fullName: values.agentName,
                          identityDocument: {
                            documentType: values.agentIdType,
                            attachments: toDocumentAttachments(agentFiles),
                          },
                        },
                      },
                    }
                  : {}),
              }
            : {
                brdt: values.dateOfBirth?.format('DDMMYYYY'),
                gndrCd: values.gender,
                ntnCd: isForeigner ? values.nationality : 'VNM',
                uiiSeCd: values.idCardType,
                cccdNo: values.idCardType === 'CCCD' ? values.idNumber : undefined,
                cmndNo: values.idCardType === 'CMND' ? values.idNumber : undefined,
                ppNo: values.idCardType === 'PSPT' ? values.idNumber : undefined,
                uiiIssuInstNm: values.issuingAuthority,
                uiiIssuDmy: values.issueDate?.format('DDMMYYYY'),
                uiiExpryDmy: values.expiryDate?.format('DDMMYYYY'),
                mctpvCd: values.resAddr?.mctpvCd,
                distCd: values.resAddr?.distCd,
                mbrDaddr1:
                  foreignerAddressType === 'OVERSEAS'
                    ? values.overseasAddress
                    : values.resAddr?.daddr,
                prmntMctpvCd: values.origAddr?.mctpvCd,
                prmntDistCd: values.origAddr?.distCd,
                prmntDaddr: values.origAddr?.daddr,
                file1UnqId: storedId(idFiles, 0),
                file2UnqId: storedId(idFiles, 1),
                ...(hasNewFiles
                  ? {
                      individual: {
                        identityDocument: {
                          documentType: values.idCardType,
                          attachments: toDocumentAttachments(idFiles),
                        },
                      },
                    }
                  : {}),
              }),
        };
        await updateMemberMutate({ mbrNo: member.memberCode, body: payload });
        documentSession.current = null;
        toast.success(t('messages.member.form.memberUpdated'));
        // Changed only after the member update succeeded; the new officer gets an e-mail
        if (values.staffInCharge && values.staffInCharge !== currentOfficerEmpNo) {
          await saveOfficer(member.memberCode, values.staffInCharge);
        }
      }

      onSuccess?.();
      onClose();
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) {
        const firstField = (err as { errorFields: { name: (string | number)[] }[] }).errorFields[0];
        if (firstField) form.scrollToField(firstField.name);
      } else {
        toast.error(errorMessage(err, t('messages.member.form.saveFailed')));
      }
    }
  };

  /** The member itself is saved already: a refused officer change is reported, not thrown. */
  const saveOfficer = async (mbrNo: string, assigneeEmpNo: string) => {
    try {
      await assignOfficer.mutateAsync({ mbrNo, assigneeEmpNo });
      toast.success(t('messages.member.form.officerChanged'));
    } catch (err) {
      toast.error(t('messages.member.form.officerChangeFailed', { error: errorMessage(err) }));
    }
  };

  const deadlineInfo = formatDeadline(member?.paymentDeadline || apiDetail?.basic?.mbrshpPayDueDt);
  // Payment deadline (decided 2026-11-23): sign-up / re-application + 15 days, applications in Pending Approval only
  const hasPaymentDeadline =
    isEdit && serverGrdCd === 'T' && serverSttsCd === 'P' && deadlineInfo.text !== '-';
  const computedPayEndDayjs = payStartDate ? payStartDate.add(1, 'year').subtract(1, 'day') : null;
  const loginIdPreview = isEdit
    ? apiDetail?.account?.lgnId || member?.loginId || ''
    : isOrganization
      ? emailInput
      : phoneInput
        ? `${phoneCountry}${phoneInput}`
        : '';

  return (
    <>
      <Popup
        open={visible}
        onCancel={handleClose}
        width={1200}
        title={isEdit ? 'Edit Member' : 'Register Member'}
        footer={null}
        className={styles.formPopup}
      >
        <div className={styles.modalContent}>
          <div className={styles.modalHeaderRow}>
            <h1 className={styles.modalTitle}>{isEdit ? 'Edit Member' : 'Register Member'}</h1>
          </div>

          <LoadingSpinner spinning={isEdit && isLoadingDetail}>
            <Form
              form={form}
              layout="vertical"
              initialValues={initial.initialValues}
              scrollToFirstError
              disabled={isLockedReadOnly}
            >
              <div className={styles.modalBodyScroll}>
                {/* AI OCR Auto-fill Banner (Figma 1:2432) */}
                {!isLockedReadOnly && (
                  <div className={styles.ocrBanner}>
                    <div className={styles.ocrLeft}>
                      <span className={styles.ocrIconCircle} aria-hidden="true">
                        <img src={aiEditSpark} alt="" width={16} height={16} />
                      </span>
                      <div className={styles.ocrTextRow}>
                        <span className={styles.ocrTitle}>AI OCR Auto-fill</span>
                        <span className={styles.ocrGuide}>
                          Attach a document to review the recognized values and apply them to the
                          form.
                        </span>
                      </div>
                    </div>
                    <Upload
                      multiple
                      showUploadList={false}
                      accept=".jpg,.jpeg,.png,.pdf"
                      beforeUpload={(file) => {
                        void validateAndUpload(file, isOrganization ? 'corp' : 'id', true);
                        return false;
                      }}
                    >
                      <ActionButton
                        intent="quaternary"
                        appearance="outlined"
                        className={styles.statusActionBtn}
                        loading={isUploading}
                      >
                        Attach Document
                      </ActionButton>
                    </Upload>
                  </div>
                )}

                {/* ── 1. Basic Information (Figma 1:2443) ─────────────────────── */}
                <div className={styles.section}>
                  <div className={styles.sectionHeader}>
                    <div className={styles.sectionHeaderTitle}>
                      <span className={styles.sectionBadge}>1</span>
                      <span className={styles.sectionTitle}>Basic Information</span>
                    </div>
                  </div>
                  <div className={styles.tableContainer}>
                    <table className={styles.detailTable}>
                      <DetailTableColGroup />
                      <tbody>
                        <tr>
                          <td className={styles.labelCell}>Member Code</td>
                          <td className={styles.valueCell}>
                            {isEdit ? (
                              member?.memberCode || '-'
                            ) : (
                              <span className={styles.autoAssignedText}>
                                Assigned automatically on registration
                              </span>
                            )}
                          </td>
                          <td className={styles.labelCell}>SGDN Member Code</td>
                          <td className={styles.valueCell}>
                            <Form.Item name="sgdnMbrCd" className={styles.formItemCompact}>
                              <TextInput />
                            </Form.Item>
                          </td>
                          <td className={styles.labelCell}>
                            Member Type<span className={styles.requiredMark}>*</span>
                          </td>
                          <td className={styles.valueCell}>
                            {isEdit ? (
                              <span>
                                {memberType === 'General'
                                  ? 'Individual'
                                  : memberType === 'Foreigner'
                                    ? 'Foreigner'
                                    : 'Organization'}
                              </span>
                            ) : (
                              <Form.Item
                                name="memberType"
                                className={styles.formItemCompact}
                                rules={[
                                  {
                                    required: true,
                                    message: t('messages.member.form.memberTypeRequired'),
                                  },
                                ]}
                              >
                                <AppSelect
                                  onChange={(val) => handleMemberTypeChange(val as MemberType)}
                                  options={[
                                    { label: 'Individual', value: 'General' },
                                    { label: 'Foreigner', value: 'Foreigner' },
                                    { label: 'Organization', value: 'Organization' },
                                  ]}
                                />
                              </Form.Item>
                            )}
                          </td>
                        </tr>
                        <tr>
                          <td className={styles.labelCell}>
                            Member Grade<span className={styles.requiredMark}>*</span>
                          </td>
                          <td className={styles.valueCell}>
                            <Form.Item
                              name="memberGrade"
                              className={styles.formItemCompact}
                              rules={[
                                {
                                  required: true,
                                  message: t('messages.member.form.memberGradeRequired'),
                                },
                              ]}
                            >
                              <AppSelect
                                options={[
                                  { label: 'Temporary Member', value: 'Temporary' },
                                  { label: 'General Member', value: 'General' },
                                  { label: 'Full Member', value: 'Full' },
                                ]}
                              />
                            </Form.Item>
                          </td>
                          <td className={styles.labelCell}>
                            Status<span className={styles.requiredMark}>*</span>
                          </td>
                          <td className={styles.valueCell}>
                            {isLockedReadOnly ? (
                              <span className={`${styles.statusLabel} ${styles.statusLocked}`}>
                                Locked
                              </span>
                            ) : (
                              <Form.Item
                                name="status"
                                className={styles.formItemCompact}
                                rules={[
                                  {
                                    required: true,
                                    message: t('messages.member.form.statusRequired'),
                                  },
                                ]}
                                onReset={() => undefined}
                              >
                                <AppSelect
                                  onChange={(val) => {
                                    if (val !== 'Rejected')
                                      form.setFieldValue('rejectionReason', '');
                                  }}
                                  options={[
                                    { label: 'Pending Approval', value: 'Pending Approval' },
                                    { label: 'Rejected', value: 'Rejected' },
                                    { label: 'Active', value: 'Active' },
                                  ]}
                                />
                              </Form.Item>
                            )}
                          </td>
                          <td className={styles.labelCell}>Sign-up Channel</td>
                          <td className={styles.valueCell}>
                            {isEdit ? member?.signUpChannel || '-' : 'Offline'}
                          </td>
                        </tr>
                        <tr>
                          <td className={styles.labelCell}>Approval Date</td>
                          <td className={styles.valueCell}>
                            {memberGrade === 'Temporary' ? (
                              '-'
                            ) : member?.approvalDate && member.approvalDate !== '-' ? (
                              member.approvalDate
                            ) : (
                              <span className={styles.autoAssignedText}>
                                Assigned automatically on change to General Member
                              </span>
                            )}
                          </td>
                          <td className={styles.labelCell}>
                            Terms Agreement Date<span className={styles.requiredMark}>*</span>
                          </td>
                          <td className={styles.valueCell}>
                            <Form.Item
                              name="termsAgreementDate"
                              className={styles.formItemCompact}
                              rules={[
                                {
                                  required: true,
                                  message: t('messages.member.form.termsDateRequired'),
                                },
                              ]}
                            >
                              <AppDatePicker
                                format="DD/MM/YYYY"
                                placeholder="DD/MM/YYYY"
                                className="w-full"
                              />
                            </Form.Item>
                          </td>
                          <td className={styles.labelCell}>
                            Staff in Charge
                            {!isEdit && <span className={styles.requiredMark}>*</span>}
                          </td>
                          <td className={styles.valueCell}>
                            {/* Saved through the assignee API after the member itself (officer gets an e-mail) */}
                            <Form.Item
                              name="staffInCharge"
                              className={styles.formItemCompact}
                              rules={
                                isEdit
                                  ? []
                                  : [
                                      {
                                        required: true,
                                        message: t('messages.member.form.officerRequired'),
                                      },
                                    ]
                              }
                            >
                              <StaffPickerInput
                                displayValue={selectedOfficerDisplay}
                                placeholder="Select Staff"
                                disabled={isLockedReadOnly}
                                onOpen={() => setStaffPickerOpen(true)}
                              />
                            </Form.Item>
                          </td>
                        </tr>
                        {statusVal === 'Rejected' && (
                          <tr>
                            <td className={styles.labelCell}>
                              Rejection Reason<span className={styles.requiredMark}>*</span>
                            </td>
                            <td className={styles.valueCell} colSpan={5}>
                              <Form.Item
                                name="rejectionReason"
                                className={styles.formItemCompact}
                                rules={[
                                  {
                                    required: true,
                                    message: t('messages.member.form.rejectionReasonRequired'),
                                  },
                                ]}
                              >
                                <TextInput maxLength={500} />
                              </Form.Item>
                            </td>
                          </tr>
                        )}
                        {hasPaymentDeadline && (
                          <tr>
                            <td className={styles.labelCell}>Membership Payment Deadline</td>
                            <td className={styles.valueCell} colSpan={5}>
                              <span
                                className={
                                  deadlineInfo.isDanger ? styles.deadlineDanger : undefined
                                }
                              >
                                {deadlineInfo.text}
                              </span>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* ── 2. Membership Information (Figma 1:2508) ────────────────── */}
                <div className={styles.section}>
                  <div className={styles.sectionHeader}>
                    <div className={styles.sectionHeaderTitle}>
                      <span className={styles.sectionBadge}>2</span>
                      <span className={styles.sectionTitle}>Membership Information</span>
                    </div>
                  </div>
                  <div className={styles.sectionBody}>
                    <div className={styles.registerPaymentBlock}>
                      <div className={styles.subHeaderRow}>
                        <span className={styles.subSectionTitle}>Register Payment</span>
                        <AppTooltip variant="default" description={registerPaymentDisabledHint}>
                          <span className={styles.deleteTrigger}>
                            <ActionButton
                              intent="quaternary"
                              appearance="outlined"
                              className={styles.statusActionBtn}
                              disabled={!canRegisterPayment || registerPayment.isPending}
                              loading={registerPayment.isPending}
                              onClick={() => void handleRegisterPayment()}
                            >
                              Register Payment
                            </ActionButton>
                          </span>
                        </AppTooltip>
                      </div>
                      <div className={styles.tableContainer}>
                        <table className={styles.detailTable}>
                          <DetailTableColGroup />
                          <tbody>
                            <tr>
                              <td className={styles.labelCell}>Type</td>
                              <td className={styles.valueCell}>
                                <div className={styles.radioGroupWrap}>
                                  <AppRadio.Group
                                    disabled={!canRegisterPayment}
                                    value={payType}
                                    onChange={(e) => setPayType(e.target.value)}
                                    options={[
                                      { label: 'Paid', value: 'Paid' },
                                      { label: 'Exempt', value: 'Exempt' },
                                    ]}
                                  />
                                </div>
                              </td>
                              <td className={styles.labelCell}>Membership Period</td>
                              <td className={styles.valueCell} colSpan={3}>
                                <div className={styles.periodRangeGroup}>
                                  <AppDatePicker
                                    format="DD/MM/YYYY"
                                    placeholder="DD/MM/YYYY"
                                    disabled={!canRegisterPayment}
                                    value={payStartDate}
                                    onChange={setPayStartDate}
                                  />
                                  <span className={styles.periodSeparator}>~</span>
                                  <AppDatePicker
                                    format="DD/MM/YYYY"
                                    placeholder="DD/MM/YYYY"
                                    value={computedPayEndDayjs}
                                    disabled
                                  />
                                </div>
                              </td>
                            </tr>
                            <tr>
                              <td className={styles.labelCell}>Payment Date</td>
                              <td className={styles.valueCell}>
                                <AppDatePicker
                                  format="DD/MM/YYYY"
                                  placeholder="DD/MM/YYYY"
                                  value={payType === 'Exempt' ? null : payDate}
                                  disabled={!canRegisterPayment || payType === 'Exempt'}
                                  onChange={setPayDate}
                                  className="w-full"
                                />
                              </td>
                              <td className={styles.valueCell} colSpan={4} />
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className={styles.subSectionBlock}>
                      <div className={styles.subSectionTitle}>Payment History</div>
                      <div className={styles.tableContainer}>
                        <table className={styles.historyTable}>
                          <colgroup>
                            <col className={styles.historyColNo} />
                            <col className={styles.historyColType} />
                            <col />
                            <col className={styles.historyColDateCompact} />
                            <col className={styles.historyColActions} />
                          </colgroup>
                          <thead>
                            <tr>
                              <th>No</th>
                              <th>Type</th>
                              <th>Membership Period</th>
                              <th>Payment Date</th>
                              <th>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {paymentHistory.length > 0 ? (
                              paymentHistory.map((row) => (
                                <tr key={row.no}>
                                  <td className={styles.historyCellCenter}>{row.no}</td>
                                  <td className={styles.historyCellLeft}>{row.type}</td>
                                  <td className={styles.historyCellLeft}>
                                    <span className={styles.historyPeriodCell}>
                                      <span
                                        className={
                                          row.isCurrent ? styles.historyPeriodCurrent : undefined
                                        }
                                      >
                                        {`${row.startDate} ~ ${row.endDate}`}
                                      </span>
                                      {row.isCurrent && (
                                        <span className={styles.currentBadge}>Current</span>
                                      )}
                                    </span>
                                  </td>
                                  <td className={styles.historyCellCenter}>{row.paymentDate}</td>
                                  <td className={styles.historyActionCell}>
                                    {row.isCurrent && isEdit && !isLockedReadOnly && (
                                      <ActionButton
                                        intent="quaternary"
                                        appearance="outlined"
                                        className={styles.statusActionBtn}
                                        loading={terminateMembership.isPending}
                                        onClick={() => setTerminateModalOpen(true)}
                                      >
                                        Terminate
                                      </ActionButton>
                                    )}
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={5} className={styles.emptyHistoryCell}>
                                  {t('messages.member.form.noMembershipHistory')}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ── 3. Account Information (Figma 1:2609) ───────────────────── */}
                <div className={styles.section}>
                  <div className={styles.sectionHeader}>
                    <div className={styles.sectionHeaderTitle}>
                      <span className={styles.sectionBadge}>3</span>
                      <span className={styles.sectionTitle}>
                        {isOrganization
                          ? 'Account Information (Contact Person)'
                          : 'Account Information'}
                      </span>
                    </div>
                  </div>
                  <div className={styles.tableContainer}>
                    <table className={styles.detailTable}>
                      <DetailTableColGroup />
                      <tbody>
                        <tr>
                          <td className={styles.labelCell}>Login ID</td>
                          <td className={styles.valueCell}>
                            <TextInput disabled value={loginIdPreview} />
                          </td>
                          <td className={styles.labelCell}>
                            Phone Number<span className={styles.requiredMark}>*</span>
                          </td>
                          <td className={styles.valueCell}>
                            <div className={styles.phoneGroup}>
                              <Form.Item name="phoneCountry" className={styles.phoneCountryItem}>
                                <AppSelect
                                  options={[
                                    { label: '+84', value: '+84' },
                                    { label: '+82', value: '+82' },
                                    { label: '+1', value: '+1' },
                                  ]}
                                />
                              </Form.Item>
                              <Form.Item
                                name="phone"
                                className={styles.phoneNumberItem}
                                rules={[
                                  {
                                    required: true,
                                    message: t('messages.member.form.phoneRequired'),
                                  },
                                  {
                                    pattern: /^\d{8,15}$/,
                                    message: t('messages.member.form.phoneInvalid'),
                                  },
                                ]}
                              >
                                <TextInput
                                  onChange={(e) => {
                                    form.setFieldValue('phone', e.target.value.replace(/\D/g, ''));
                                  }}
                                />
                              </Form.Item>
                            </div>
                          </td>
                          <td className={styles.labelCell}>
                            {isOrganization ? 'Representative Email' : 'Email Address'}
                            <span className={styles.requiredMark}>*</span>
                          </td>
                          <td className={styles.valueCell}>
                            <Form.Item
                              name="email"
                              className={styles.formItemCompact}
                              rules={[
                                {
                                  required: true,
                                  message: t('messages.member.form.emailRequired'),
                                },
                                { type: 'email', message: t('messages.member.form.emailInvalid') },
                              ]}
                            >
                              <TextInput />
                            </Form.Item>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* ── Individual / Foreigner Sections (Figma 1:2630 / 1:2715) ── */}
                {!isOrganization ? (
                  <>
                    <div className={styles.section}>
                      <div className={styles.sectionHeader}>
                        <div className={styles.sectionHeaderTitle}>
                          <span className={styles.sectionBadge}>4</span>
                          <span className={styles.sectionTitle}>ID Card Information</span>
                        </div>
                      </div>
                      <div className={styles.sectionBody}>
                        <div className={styles.tableContainer}>
                          <table className={styles.detailTable}>
                            <DetailTableColGroup />
                            <tbody>
                              <tr>
                                <td className={styles.labelCell}>
                                  Full Name<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="fullName"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.fullNameRequired'),
                                      },
                                    ]}
                                  >
                                    <TextInput />
                                  </Form.Item>
                                </td>
                                <td className={styles.labelCell}>
                                  Date of Birth<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="dateOfBirth"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.dobRequired'),
                                      },
                                    ]}
                                  >
                                    <AppDatePicker
                                      format="DD/MM/YYYY"
                                      placeholder="DD/MM/YYYY"
                                      className="w-full"
                                    />
                                  </Form.Item>
                                </td>
                                <td className={styles.labelCell}>
                                  Gender<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="gender"
                                    className={`${styles.formItemCompact} ${styles.radioGroupWrap}`}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.genderRequired'),
                                      },
                                    ]}
                                  >
                                    <AppRadio.Group
                                      options={[
                                        { label: 'Male', value: 'M' },
                                        { label: 'Female', value: 'F' },
                                      ]}
                                    />
                                  </Form.Item>
                                </td>
                              </tr>
                              <tr>
                                <td className={styles.labelCell}>
                                  Nationality<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  {isForeigner ? (
                                    <Form.Item
                                      name="nationality"
                                      className={styles.formItemCompact}
                                      rules={[
                                        {
                                          required: true,
                                          message: t('messages.member.form.nationalityRequired'),
                                        },
                                      ]}
                                    >
                                      <AppSelect
                                        showSearch
                                        placeholder="Select"
                                        options={[
                                          { label: 'Korea (KOR)', value: 'KOR' },
                                          { label: 'Japan (JPN)', value: 'JPN' },
                                          { label: 'Singapore (SGP)', value: 'SGP' },
                                          { label: 'United States (USA)', value: 'USA' },
                                          { label: 'China (CHN)', value: 'CHN' },
                                        ]}
                                      />
                                    </Form.Item>
                                  ) : (
                                    <TextInput value="Vietnamese" disabled />
                                  )}
                                </td>
                                <td className={styles.labelCell}>
                                  ID Card Type<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="idCardType"
                                    className={`${styles.formItemCompact} ${styles.radioGroupWrap}`}
                                  >
                                    <AppRadio.Group
                                      onChange={(e) => handleIdCardTypeChange(e.target.value)}
                                      options={[
                                        { label: 'CCCD', value: 'CCCD', disabled: isForeigner },
                                        { label: 'CMND', value: 'CMND', disabled: isForeigner },
                                        { label: 'Passport', value: 'PSPT' },
                                      ]}
                                    />
                                  </Form.Item>
                                </td>
                                <td className={styles.labelCell}>
                                  ID Card Number<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="idNumber"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.idNumberRequired'),
                                      },
                                      {
                                        validator: (_, val) => {
                                          if (!val) return Promise.resolve();
                                          if (idCardType === 'CCCD' && !/^\d{12}$/.test(val)) {
                                            return Promise.reject(
                                              t('messages.member.form.cccdInvalid'),
                                            );
                                          }
                                          if (
                                            idCardType === 'CMND' &&
                                            !/^(\d{9}|\d{12})$/.test(val)
                                          ) {
                                            return Promise.reject(
                                              t('messages.member.form.cmndInvalid'),
                                            );
                                          }
                                          if (
                                            idCardType === 'PSPT' &&
                                            !/^[A-Za-z0-9]+$/.test(val)
                                          ) {
                                            return Promise.reject(
                                              t('messages.member.form.passportInvalid'),
                                            );
                                          }
                                          return Promise.resolve();
                                        },
                                      },
                                    ]}
                                  >
                                    <TextInput />
                                  </Form.Item>
                                </td>
                              </tr>
                              <tr>
                                <td className={styles.labelCell}>
                                  Issuing Authority<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="issuingAuthority"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.issuingAuthorityRequired'),
                                      },
                                    ]}
                                  >
                                    <TextInput />
                                  </Form.Item>
                                </td>
                                <td className={styles.labelCell}>
                                  Issue Date<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="issueDate"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.issueDateRequired'),
                                      },
                                    ]}
                                  >
                                    <AppDatePicker
                                      format="DD/MM/YYYY"
                                      placeholder="DD/MM/YYYY"
                                      className="w-full"
                                    />
                                  </Form.Item>
                                </td>
                                {idCardType !== 'CMND' ? (
                                  <>
                                    <td className={styles.labelCell}>
                                      Expiry Date<span className={styles.requiredMark}>*</span>
                                    </td>
                                    <td className={styles.valueCell}>
                                      <Form.Item
                                        name="expiryDate"
                                        className={styles.formItemCompact}
                                        rules={[
                                          {
                                            required: true,
                                            message: t('messages.member.form.expiryDateRequired'),
                                          },
                                        ]}
                                      >
                                        <AppDatePicker
                                          format="DD/MM/YYYY"
                                          placeholder="DD/MM/YYYY"
                                          className="w-full"
                                        />
                                      </Form.Item>
                                    </td>
                                  </>
                                ) : (
                                  <td className={styles.valueCell} colSpan={2} />
                                )}
                              </tr>
                            </tbody>
                          </table>
                        </div>

                        <AttachmentSection
                          files={idFiles}
                          disabled={isLockedReadOnly}
                          uploading={isUploading}
                          onUpload={(f) => {
                            void validateAndUpload(f, 'id', true);
                          }}
                          onRemove={(idx) => handleRemoveFile('id', idx)}
                          onOpen={handleOpenAttachment}
                        />
                      </div>
                    </div>

                    <div className={styles.section}>
                      <div className={styles.sectionHeader}>
                        <div className={styles.sectionHeaderTitle}>
                          <span className={styles.sectionBadge}>5</span>
                          <span className={styles.sectionTitle}>Address Information</span>
                        </div>
                      </div>
                      <div className={styles.sectionBody}>
                        {isForeigner ? (
                          <>
                            <Form.Item
                              name="foreignerAddressType"
                              className={`${styles.formItemCompact} ${styles.radioGroupWrap}`}
                            >
                              <AppRadio.Group
                                onChange={() => {
                                  form.setFieldsValue({ resAddr: {}, overseasAddress: '' });
                                }}
                                options={[
                                  { label: 'Vietnam Address', value: 'VN' },
                                  { label: 'Overseas Address', value: 'OVERSEAS' },
                                ]}
                              />
                            </Form.Item>
                            {foreignerAddressType === 'VN' ? (
                              <div className={styles.subSectionBlock}>
                                <div className={styles.subSectionTitle}>Vietnam Address</div>
                                <div className={styles.tableContainer}>
                                  <table className={styles.detailTable}>
                                    <DetailTableColGroup />
                                    <tbody>
                                      <CascadedAddressRows
                                        form={form}
                                        prefix="resAddr"
                                        disabled={isLockedReadOnly}
                                      />
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            ) : (
                              <div className={styles.subSectionBlock}>
                                <div className={styles.subSectionTitle}>Overseas Address</div>
                                <div className={styles.tableContainer}>
                                  <table className={styles.detailTable}>
                                    <DetailTableColGroup />
                                    <tbody>
                                      <tr>
                                        <td className={styles.labelCell}>
                                          Address<span className={styles.requiredMark}>*</span>
                                        </td>
                                        <td className={styles.valueCell} colSpan={5}>
                                          <Form.Item
                                            name="overseasAddress"
                                            className={styles.formItemCompact}
                                            rules={[
                                              {
                                                required: true,
                                                message: t('messages.member.form.addressRequired'),
                                              },
                                            ]}
                                          >
                                            <TextInput placeholder="Full address (street, city, state, country)" />
                                          </Form.Item>
                                        </td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}
                          </>
                        ) : idCardType === 'PSPT' ? (
                          <div className={styles.subSectionBlock}>
                            <div className={styles.subSectionTitle}>Place of Origin</div>
                            <div className={styles.tableContainer}>
                              <table className={styles.detailTable}>
                                <DetailTableColGroup />
                                <tbody>
                                  <CascadedAddressRows
                                    form={form}
                                    prefix="origAddr"
                                    disabled={isLockedReadOnly}
                                    optional
                                  />
                                </tbody>
                              </table>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className={styles.subSectionBlock}>
                              <div className={styles.subSectionTitle}>Place of Residence</div>
                              <div className={styles.tableContainer}>
                                <table className={styles.detailTable}>
                                  <DetailTableColGroup />
                                  <tbody>
                                    <CascadedAddressRows
                                      form={form}
                                      prefix="resAddr"
                                      disabled={isLockedReadOnly}
                                    />
                                  </tbody>
                                </table>
                              </div>
                            </div>

                            <div className={styles.subSectionBlock}>
                              <div className={styles.subHeaderInline}>
                                <span className={styles.subSectionTitle}>Place of Origin</span>
                                <Form.Item
                                  name="sameAsResidence"
                                  valuePropName="checked"
                                  className={styles.formItemCompact}
                                >
                                  <AppCheckbox>Same as Place of Residence</AppCheckbox>
                                </Form.Item>
                              </div>
                              <div className={styles.tableContainer}>
                                <table className={styles.detailTable}>
                                  <DetailTableColGroup />
                                  <tbody>
                                    <CascadedAddressRows
                                      form={form}
                                      prefix="origAddr"
                                      disabled={isLockedReadOnly || sameAsResidence}
                                    />
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  /* ── Organization Sections (Figma 1:3120) ──────────────────── */
                  <>
                    <div className={styles.section}>
                      <div className={styles.sectionHeader}>
                        <div className={styles.sectionHeaderTitle}>
                          <span className={styles.sectionBadge}>4</span>
                          <span className={styles.sectionTitle}>Company Information</span>
                        </div>
                      </div>
                      <div className={styles.sectionBody}>
                        <div className={styles.tableContainer}>
                          <table className={styles.detailTable}>
                            <DetailTableColGroup />
                            <tbody>
                              <tr>
                                <td className={styles.labelCell}>
                                  Company Name<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="companyName"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.companyNameRequired'),
                                      },
                                    ]}
                                  >
                                    <TextInput />
                                  </Form.Item>
                                </td>
                                <td className={styles.labelCell}>
                                  Charter Capital<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="charterCapital"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.charterCapitalRequired'),
                                      },
                                    ]}
                                  >
                                    <TextInput
                                      suffix="VND"
                                      onChange={(e) => {
                                        form.setFieldValue(
                                          'charterCapital',
                                          formatCapitalVnd(e.target.value),
                                        );
                                      }}
                                    />
                                  </Form.Item>
                                </td>
                                <td className={styles.labelCell}>
                                  Legal Document Type<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="legalDocType"
                                    className={`${styles.formItemCompact} ${styles.radioGroupWrap}`}
                                  >
                                    <AppRadio.Group options={LEGAL_DOC_RADIO_OPTIONS} />
                                  </Form.Item>
                                </td>
                              </tr>
                              <tr>
                                <td className={styles.labelCell}>
                                  Enterprise Code (MST)
                                  <span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="mstNo"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.mstRequired'),
                                      },
                                      {
                                        pattern: /^(\d{10}|\d{10}-\d{3}|\d{13})$/,
                                        message: t('messages.member.form.mstInvalid'),
                                      },
                                    ]}
                                  >
                                    <TextInput />
                                  </Form.Item>
                                </td>
                                <td className={styles.labelCell}>
                                  Issuing Authority<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="corpIssuingAuthority"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.issuingAuthorityRequired'),
                                      },
                                    ]}
                                  >
                                    <TextInput />
                                  </Form.Item>
                                </td>
                                <td className={styles.labelCell}>
                                  Issue Date<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="corpIssueDate"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.issueDateRequired'),
                                      },
                                    ]}
                                  >
                                    <AppDatePicker
                                      format="DD/MM/YYYY"
                                      placeholder="DD/MM/YYYY"
                                      className="w-full"
                                    />
                                  </Form.Item>
                                </td>
                              </tr>
                              {canEditEffectiveDate && (
                                <tr>
                                  <td className={styles.labelCell}>Effective / Reissue Date</td>
                                  <td className={styles.valueCell} colSpan={5}>
                                    <Form.Item
                                      name="corpEffectiveDate"
                                      className={styles.formItemCompact}
                                    >
                                      <AppDatePicker
                                        format="DD/MM/YYYY"
                                        placeholder="DD/MM/YYYY"
                                        className="w-full"
                                      />
                                    </Form.Item>
                                  </td>
                                </tr>
                              )}
                              {legalDocType === 'I' && (
                                <tr>
                                  <td className={styles.labelCell}>
                                    Project Code<span className={styles.requiredMark}>*</span>
                                  </td>
                                  <td className={styles.valueCell} colSpan={5}>
                                    <Form.Item
                                      name="projectCode"
                                      className={styles.formItemCompact}
                                      rules={[
                                        {
                                          required: true,
                                          message: t('messages.member.form.projectCodeRequired'),
                                        },
                                      ]}
                                    >
                                      <TextInput />
                                    </Form.Item>
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>

                        <div className={styles.subSectionBlock}>
                          <div className={styles.subSectionTitle}>Company Address</div>
                          <div className={styles.tableContainer}>
                            <table className={styles.detailTable}>
                              <DetailTableColGroup />
                              <tbody>
                                <CascadedAddressRows
                                  form={form}
                                  prefix="corpAddr"
                                  disabled={isLockedReadOnly}
                                />
                              </tbody>
                            </table>
                          </div>
                        </div>

                        <AttachmentSection
                          files={corpFiles}
                          disabled={isLockedReadOnly}
                          uploading={isUploading}
                          onUpload={(f) => {
                            void validateAndUpload(f, 'corp', true);
                          }}
                          onRemove={(idx) => handleRemoveFile('corp', idx)}
                          onOpen={handleOpenAttachment}
                        />
                      </div>
                    </div>

                    <div className={styles.section}>
                      <div className={styles.sectionHeader}>
                        <div className={styles.sectionHeaderTitle}>
                          <span className={styles.sectionBadge}>5</span>
                          <span className={styles.sectionTitle}>
                            Legal Representative Information
                          </span>
                        </div>
                      </div>
                      <div className={styles.sectionBody}>
                        <div className={styles.tableContainer}>
                          <table className={styles.detailTable}>
                            <DetailTableColGroup />
                            <tbody>
                              <tr>
                                <td className={styles.labelCell}>
                                  Full Name<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="legalRepName"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.fullNameRequired'),
                                      },
                                    ]}
                                  >
                                    <TextInput />
                                  </Form.Item>
                                </td>
                                <td className={styles.labelCell}>
                                  Position<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="legalRepPosition"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.positionRequired'),
                                      },
                                    ]}
                                  >
                                    <TextInput />
                                  </Form.Item>
                                </td>
                                <td className={styles.valueCell} colSpan={2} />
                              </tr>
                              <tr>
                                <td className={styles.labelCell}>
                                  ID Card Type<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="legalRepIdType"
                                    className={`${styles.formItemCompact} ${styles.radioGroupWrap}`}
                                  >
                                    <AppRadio.Group options={ID_CARD_RADIO_OPTIONS} />
                                  </Form.Item>
                                </td>
                                <td className={styles.labelCell}>
                                  ID Card Number<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="legalRepIdNumber"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.idNumberRequired'),
                                      },
                                    ]}
                                  >
                                    <TextInput />
                                  </Form.Item>
                                </td>
                                <td className={styles.labelCell}>
                                  Issuing Authority<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="legalRepIssuingAuthority"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.issuingAuthorityRequired'),
                                      },
                                    ]}
                                  >
                                    <TextInput />
                                  </Form.Item>
                                </td>
                              </tr>
                              <tr>
                                <td className={styles.labelCell}>
                                  Issue Date<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="legalRepIssueDate"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.issueDateRequired'),
                                      },
                                    ]}
                                  >
                                    <AppDatePicker
                                      format="DD/MM/YYYY"
                                      placeholder="DD/MM/YYYY"
                                      className="w-full"
                                    />
                                  </Form.Item>
                                </td>
                                {legalRepIdType !== 'CMND' ? (
                                  <>
                                    <td className={styles.labelCell}>
                                      Expiry Date<span className={styles.requiredMark}>*</span>
                                    </td>
                                    <td className={styles.valueCell}>
                                      <Form.Item
                                        name="legalRepExpiryDate"
                                        className={styles.formItemCompact}
                                        rules={[
                                          {
                                            required: true,
                                            message: t('messages.member.form.expiryDateRequired'),
                                          },
                                        ]}
                                      >
                                        <AppDatePicker
                                          format="DD/MM/YYYY"
                                          placeholder="DD/MM/YYYY"
                                          className="w-full"
                                        />
                                      </Form.Item>
                                    </td>
                                    <td className={styles.valueCell} colSpan={2} />
                                  </>
                                ) : (
                                  <td className={styles.valueCell} colSpan={4} />
                                )}
                              </tr>
                            </tbody>
                          </table>
                        </div>

                        <div className={styles.subSectionBlock}>
                          <div className={styles.subSectionTitle}>Legal Representative Address</div>
                          <div className={styles.tableContainer}>
                            <table className={styles.detailTable}>
                              <DetailTableColGroup />
                              <tbody>
                                <CascadedAddressRows
                                  form={form}
                                  prefix="legalRepAddr"
                                  disabled={isLockedReadOnly}
                                />
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className={styles.section}>
                      <div className={styles.sectionHeader}>
                        <div className={styles.sectionHeaderTitle}>
                          <span className={styles.sectionBadge}>6</span>
                          <span className={styles.sectionTitle}>
                            Contact Person (Authorized Representative) Information
                          </span>
                        </div>
                      </div>
                      <div className={styles.sectionBody}>
                        <div className={styles.tableContainer}>
                          <table className={styles.detailTable}>
                            <DetailTableColGroup />
                            <tbody>
                              <tr>
                                <td className={styles.labelCell}>
                                  Applied by Legal Representative
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="selfApplyYn"
                                    className={`${styles.formItemCompact} ${styles.radioGroupWrap}`}
                                  >
                                    <AppRadio.Group
                                      onChange={(e) => handleSelfApplyChange(e.target.value)}
                                      options={[
                                        { label: 'Y', value: 'Y' },
                                        { label: 'N', value: 'N' },
                                      ]}
                                    />
                                  </Form.Item>
                                </td>
                                <td className={styles.labelCell}>
                                  Full Name<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="agentName"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.fullNameRequired'),
                                      },
                                    ]}
                                  >
                                    <TextInput disabled={selfApplyYn === 'Y'} />
                                  </Form.Item>
                                </td>
                                <td className={styles.valueCell} colSpan={2} />
                              </tr>
                              <tr>
                                <td className={styles.labelCell}>
                                  ID Card Type<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="agentIdType"
                                    className={`${styles.formItemCompact} ${styles.radioGroupWrap}`}
                                  >
                                    <AppRadio.Group
                                      disabled={selfApplyYn === 'Y'}
                                      options={ID_CARD_RADIO_OPTIONS}
                                    />
                                  </Form.Item>
                                </td>
                                <td className={styles.labelCell}>
                                  ID Card Number<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="agentIdNumber"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.idNumberRequired'),
                                      },
                                    ]}
                                  >
                                    <TextInput disabled={selfApplyYn === 'Y'} />
                                  </Form.Item>
                                </td>
                                <td className={styles.labelCell}>
                                  Issuing Authority<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="agentIssuingAuthority"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.issuingAuthorityRequired'),
                                      },
                                    ]}
                                  >
                                    <TextInput disabled={selfApplyYn === 'Y'} />
                                  </Form.Item>
                                </td>
                              </tr>
                              <tr>
                                <td className={styles.labelCell}>
                                  Issue Date<span className={styles.requiredMark}>*</span>
                                </td>
                                <td className={styles.valueCell}>
                                  <Form.Item
                                    name="agentIssueDate"
                                    className={styles.formItemCompact}
                                    rules={[
                                      {
                                        required: true,
                                        message: t('messages.member.form.issueDateRequired'),
                                      },
                                    ]}
                                  >
                                    <AppDatePicker
                                      disabled={selfApplyYn === 'Y'}
                                      format="DD/MM/YYYY"
                                      placeholder="DD/MM/YYYY"
                                      className="w-full"
                                    />
                                  </Form.Item>
                                </td>
                                {agentIdType !== 'CMND' ? (
                                  <>
                                    <td className={styles.labelCell}>
                                      Expiry Date<span className={styles.requiredMark}>*</span>
                                    </td>
                                    <td className={styles.valueCell}>
                                      <Form.Item
                                        name="agentExpiryDate"
                                        className={styles.formItemCompact}
                                        rules={[
                                          {
                                            required: true,
                                            message: t('messages.member.form.expiryDateRequired'),
                                          },
                                        ]}
                                      >
                                        <AppDatePicker
                                          disabled={selfApplyYn === 'Y'}
                                          format="DD/MM/YYYY"
                                          placeholder="DD/MM/YYYY"
                                          className="w-full"
                                        />
                                      </Form.Item>
                                    </td>
                                    <td className={styles.valueCell} colSpan={2} />
                                  </>
                                ) : (
                                  <td className={styles.valueCell} colSpan={4} />
                                )}
                              </tr>
                            </tbody>
                          </table>
                        </div>

                        <div className={styles.subSectionBlock}>
                          <div className={styles.subSectionTitle}>Contact Person Address</div>
                          <div className={styles.tableContainer}>
                            <table className={styles.detailTable}>
                              <DetailTableColGroup />
                              <tbody>
                                <CascadedAddressRows
                                  form={form}
                                  prefix="agentAddr"
                                  disabled={isLockedReadOnly || selfApplyYn === 'Y'}
                                />
                              </tbody>
                            </table>
                          </div>
                        </div>

                        <AttachmentSection
                          files={agentFiles}
                          disabled={isLockedReadOnly}
                          uploading={isUploading}
                          onUpload={(f) => {
                            void validateAndUpload(f, 'agent');
                          }}
                          onRemove={(idx) => handleRemoveFile('agent', idx)}
                          onOpen={handleOpenAttachment}
                        />
                      </div>
                    </div>

                    <div className={styles.section}>
                      <div className={styles.sectionHeader}>
                        <div className={styles.sectionHeaderTitle}>
                          <span className={styles.sectionBadge}>7</span>
                          <span className={styles.sectionTitle}>Power of Attorney</span>
                        </div>
                      </div>
                      <AttachmentSection
                        files={poaFiles}
                        disabled={isLockedReadOnly}
                        uploading={isUploading}
                        onUpload={(f) => {
                          void validateAndUpload(f, 'poa');
                        }}
                        onRemove={(idx) => handleRemoveFile('poa', idx)}
                        onOpen={handleOpenAttachment}
                      />
                    </div>
                  </>
                )}
              </div>
            </Form>
          </LoadingSpinner>

          {/* Fixed Bottom Footer */}
          <div className={styles.footerActions}>
            <div className={styles.footerRight}>
              <ActionButton intent="primary" appearance="outlined" onClick={handleClose}>
                Cancel
              </ActionButton>
              {!isLockedReadOnly && (
                <ActionButton
                  intent="primary"
                  appearance="filled"
                  disabled={isCreating || isUpdating || assignOfficer.isPending}
                  onClick={handleSubmit}
                >
                  {isEdit ? 'Save' : 'Register'}
                </ActionButton>
              )}
            </div>
          </div>
        </div>
      </Popup>

      {/* Staff Search Popup (VPA020500P01 / Figma 1:6089) for picking Staff in Charge */}
      <StaffSearchModal
        open={staffPickerOpen}
        candidates={staffCandidates}
        loading={isLoadingOfficers}
        selectedEmpNo={staffInChargeVal}
        onSelect={(staff) => {
          form.setFieldValue('staffInCharge', staff.empNo);
          setPickedOfficer(staff);
        }}
        onClose={() => setStaffPickerOpen(false)}
      />

      {/* Terminate Membership Confirmation Popup (C01) */}
      <Popup
        open={terminateModalOpen}
        status="confirm"
        title={t('messages.member.form.terminateMembershipTitle')}
        confirmText="Terminate"
        cancelText="Cancel"
        confirmLoading={terminateMembership.isPending}
        onCancel={() => setTerminateModalOpen(false)}
        onConfirm={() => void handleConfirmTerminate()}
      >
        {t('messages.member.form.terminateMembershipConfirm')}
      </Popup>
    </>
  );
}
