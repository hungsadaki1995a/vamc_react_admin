import FileTypeIcon from '@/components/common/file/FileTypeIcon';
import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Form, Upload } from 'antd';
import ActionButton from '@/components/common/actions/ActionButton';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import AppRadio from '@/components/inputs/AppRadio';
import AppSelect from '@/components/inputs/AppSelect';
import TextArea from '@/components/inputs/TextArea';
import TextInput from '@/components/inputs/TextInput';
import type { FormInstance } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import { aiEditSpark, fileX, search } from '@/assets/images';
import dayjs from 'dayjs';
import { MEMBER_FEE_ERRORS } from '@/api/member/member-fee-api';
import type { RegisterMembershipPaymentRequest } from '@/api/member/member-fee-api';
import { apiErrorCode, errorMessage } from '@/utils/system-utils';
import type { OcrDocType, OcrIdSubtype, OcrJob } from '@/api/common/ocr-api';
import {
  ID_SUBTYPES,
  idSubtypeOf,
  isIdDocument,
  ocrFilesValid,
  ocrLines,
} from '@/features/npl/_shared/ocr-box';
import type { OcrApplied, OcrLine } from '@/features/npl/_shared/ocr-box';
import { idSides } from '@/features/npl/_shared/ocr-job';
import { ocrReviewLabels } from '@/features/npl/_shared/ocr-result';
import { useOcrJob } from '@/features/npl/_shared/use-ocr-job';
import {
  MEMBER_OCR_SCREEN,
  SECTION_DOCUMENT,
  memberOcrDocuments,
  memberOcrLabels,
  memberOcrSection,
  memberOcrSubtype,
  memberOcrValues,
} from './member-ocr';
import { buildFeeHistoryRows, draftFeeRow, nextPeriodStart } from './member-fee-history';
import type { FeeHistoryRow } from './member-fee-history';
import {
  useMemberFeePayments,
  useRegisterMembershipPayment,
  useTerminateMembership,
} from './use-member-fee';
import { useNotify } from '@/hooks/use-notify';
import { useAuthStore } from '@/stores/auth-store';
import EmployeeSearchPopup from '@/features/approval/_shared/EmployeeSearchPopup';
import type { PickedEmployee } from '@/features/approval/_shared/EmployeeSearchPopup';
import { MEMBER_JOIN_OFFICER_STEP, MEMBER_JOIN_PROCESS } from '@/api/member/member-approval-api';
import {
  useApproveMemberApplication,
  useAssignMemberOfficer,
  useRejectMemberApplication,
  useResubmitPaperApplication,
} from './use-member-approval';
import type {
  CreateMemberRequest,
  UpdateMemberRequest,
  MemberAttachmentDto,
  MemberAddressDto,
  MemberDetailResponse,
} from '@/api/generated/types.gen';

import type { MemberItem, MemberType, MemberGrade, MemberStatus } from './member.types';
import {
  memberDetailStatus,
  useMemberDetail,
  useCreateMember,
  useUpdateMember,
  useActiveProvinces,
  useActiveDistricts,
  useUploadMemberDocument,
  useRemoveMemberDocument,
  useOpenAttachment,
  useResendTempPassword,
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
  /** Set for a file uploaded in this session: the slot it was stored in, and the file itself. */
  slot?: MemberDocumentSlot;
  file?: File;
}

type DocumentSection = 'id' | 'corp' | 'agent' | 'poa';

/** BIZ_LICENSE and POA take several files; the ID slots take one each. */
const MAX_FILES_PER_MULTI_SLOT = 5;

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

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'pdf'];

/** Nationality of a foreigner. */
const FOREIGN_NATIONALITIES = ['KOR', 'JPN', 'SGP', 'USA', 'CHN'] as const;

/** Lines under the "AI OCR Auto-fill" banner. */
const OCR_NOTE_CLASS: Record<OcrLine['tone'], string> = {
  error: styles.ocrNoteError,
  info: styles.ocrNoteInfo,
  ok: styles.ocrNoteOk,
  check: styles.ocrNoteCheck,
};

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

function mapAttachmentList(files?: MemberAttachmentDto[]): UploadedFileItem[] {
  return (files ?? [])
    .filter((f) => Boolean(f.fileUnqId || f.fileNm))
    .map((f) => ({
      fileUnqId: f.fileUnqId || '',
      fileNm: f.fileNm || '',
      url: f.previewUrl || f.downloadUrl,
    }));
}

/** Label / value × 3: every table of the form shares one grid, so short rows line up with the full ones. */
function FormColumns() {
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

interface AddressFieldsProps {
  form: FormInstance;
  prefix: string;
  disabled?: boolean;
  optional?: boolean;
}

function toAddressRequest(address?: MemberAddressDto) {
  if (!address?.daddr?.trim()) return undefined;
  return {
    provinceCode: address.mctpvCd,
    wardCode: address.distCd,
    addressLine: address.daddr,
  };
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
          {t('member.form.provinceCity')}
          {isRequired && <span className={styles.requiredMark}>*</span>}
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
              placeholder={t('member.form.selectProvinceCity')}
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
          {t('member.form.district')}
          {isRequired && <span className={styles.requiredMark}>*</span>}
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
              placeholder={t('member.form.selectDistrict')}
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
          {t('member.form.detailedAddress')}
          {isRequired && <span className={styles.requiredMark}>*</span>}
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
              placeholder={t('member.form.detailedAddressPlaceholder')}
            />
          </Form.Item>
        </td>
      </tr>
    </>
  );
}

interface AttachmentBlockProps {
  files: UploadedFileItem[];
  guideText?: string;
  required?: boolean;
  disabled?: boolean;
  uploading?: boolean;
  onUpload: (file: File) => void;
  onRemove: (idx: number) => void;
  onOpen: (url: string) => void;
}

/** "Attachments | Total n" with [Upload File], and the files below it. */
function AttachmentBlock({
  files,
  guideText,
  required = false,
  disabled = false,
  uploading = false,
  onUpload,
  onRemove,
  onOpen,
}: AttachmentBlockProps) {
  const { t } = useTranslation();
  return (
    <div className={styles.attachments}>
      <div className={styles.subHeaderRow}>
        <span className={styles.subSectionTitle}>
          {t('member.form.attachments')}
          {required && <span className={styles.requiredMark}>*</span>}
        </span>
        <span className={styles.attachmentTotal}>
          {t('member.total')} <strong>{files.length}</strong>
        </span>
        {guideText && <span className={styles.uploadGuide}>{guideText}</span>}
        {!disabled && (
          <div className="ml-auto">
            <Upload
              showUploadList={false}
              accept=".jpg,.jpeg,.png,.pdf"
              beforeUpload={(file) => {
                onUpload(file);
                return false;
              }}
            >
              <ActionButton loading={uploading}>{t('member.form.uploadFile')}</ActionButton>
            </Upload>
          </div>
        )}
      </div>
      {files.length > 0 ? (
        <div className={styles.attachmentsList}>
          {files.map((f, idx) => (
            <div key={`${f.fileUnqId}-${idx}`} className={styles.inlineGroup}>
              <a
                href={f.url || '#'}
                className={styles.attachmentItem}
                onClick={(e) => {
                  e.preventDefault();
                  if (f.url) onOpen(f.url);
                }}
              >
                <FileTypeIcon name={f.fileNm} size={16} />
                <span>{f.fileNm || t('member.form.document')}</span>
              </a>
              {!disabled && (
                <DeleteOutlined
                  className="text-red-500! cursor-pointer text-[12px]!"
                  onClick={() => onRemove(idx)}
                />
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.attachmentsEmpty}>
          <img src={fileX} alt="" width={32} height={32} />
          {t('messages.member.form.noFilesAttached')}
        </div>
      )}
    </div>
  );
}

/** "Name (EMP0000001)"; empty when no officer is assigned. */
function formatOfficer(name?: string, empNo?: string) {
  if (!empNo) return '';
  return name ? `${name} (${empNo})` : empNo;
}

interface StaffFieldProps {
  /** Employee number, set by the form item. */
  value?: string;
  nameOf: (empNo?: string) => string | undefined;
  disabled: boolean;
  onSearch: () => void;
}

/** Read-only name with a magnifier that opens Staff Search (VPA020500P01). */
function StaffField({ value, nameOf, disabled, onSearch }: StaffFieldProps) {
  const { t } = useTranslation();
  return (
    <TextInput
      readOnly
      placeholder={t('member.form.selectStaff')}
      value={formatOfficer(nameOf(value), value)}
      className={disabled ? undefined : styles.pickerInput}
      suffix={<img src={search} alt="" width={16} height={16} />}
      onClick={disabled ? undefined : onSearch}
      onPressEnter={disabled ? undefined : onSearch}
    />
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
        // Registered by staff with the original documents: active at once
        memberGrade: 'General',
        status: 'Active',
        termsAgreementDate: dayjs(),
        gender: 'M',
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
  const mappedStatus: MemberStatus = memberDetailStatus(apiDetail) ?? 'Active';

  const idTypeCode = apiDetail.identity?.uiiSeCd || (mappedType === 'Foreigner' ? 'PSPT' : 'CCCD');
  const isOverseas =
    mappedType === 'Foreigner' &&
    !apiDetail.currentAddress?.mctpvCd &&
    Boolean(apiDetail.permanentAddress?.daddr);

  const legalRep = apiDetail.legalRepresentative;
  const isSelfApplied = apiDetail.selfApplyYn === 'Y';
  // The legal representative who applied in person is the contact person: the server sends no agent then
  const agent = apiDetail.authorizedAgent ?? (isSelfApplied ? legalRep : undefined);

  return {
    initialValues: {
      sgdnMbrCd: apiDetail.basic?.sgdnMbrCd || '',
      memberType: mappedType,
      memberGrade: mappedGrade,
      status: mappedStatus,
      termsAgreementDate:
        parseDateValue(
          apiDetail.basic?.trmsAgreDt || apiDetail.basic?.aplyDt || member.applicationDate,
        ) || dayjs(),
      staffInCharge: apiDetail.basic?.officerEmpNo || undefined,
      rejectionReason: apiDetail.basic?.splmntRqstCn || '',
      phoneCountry: apiDetail.account?.intlTelnoNtnNo || '+84',
      phone: (apiDetail.account?.rawTelno || apiDetail.account?.telno || '').replace(/\D/g, ''),
      // Not in the generated types yet (regenerate with `pnpm api:generate`)
      fax: ((apiDetail.account as { rawFaxNo?: string } | undefined)?.rawFaxNo || '').replace(
        /\D/g,
        '',
      ),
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
      origAddr: apiDetail.originAddress || {},
      sameAsResidence: apiDetail.originSameAsResidence === true,
      companyName: apiDetail.corporate?.orgnzNm || member.companyName || '',
      charterCapital: formatCapitalVnd(apiDetail.corporate?.chrtrCptlAmt),
      legalDocType: apiDetail.corporate?.lglDcmntSeCd || 'B',
      mstNo: apiDetail.corporate?.rawMstNo || apiDetail.corporate?.mstNo || '',
      projectCode: apiDetail.corporate?.orgnzBrno || '',
      corpIssuingAuthority: apiDetail.corporate?.issuInstNm || '',
      corpIssueDate: parseDateValue(apiDetail.corporate?.issuDt),
      corpEffectiveDate: parseDateValue(apiDetail.corporate?.efctDt),
      corpAddr: apiDetail.corporate?.headOfficeAddress || {},
      legalRepName: legalRep?.fullNm || '',
      legalRepPosition: legalRep?.jbpsNm || '',
      legalRepIdType: legalRep?.uiiSeCd || 'CCCD',
      legalRepIdNumber: legalRep?.rawUiiNo || legalRep?.uiiNo || '',
      legalRepIssuingAuthority: legalRep?.issuInstNm || '',
      legalRepIssueDate: parseDateValue(legalRep?.issuDt),
      legalRepExpiryDate: parseDateValue(legalRep?.expryDt),
      legalRepAddr: legalRep?.address || {},
      selfApplyYn: isSelfApplied ? 'Y' : 'N',
      agentName: agent?.fullNm || '',
      agentIdType: agent?.uiiSeCd || 'CCCD',
      agentIdNumber: agent?.rawUiiNo || agent?.uiiNo || '',
      agentIssuingAuthority: agent?.issuInstNm || '',
      agentIssueDate: parseDateValue(agent?.issuDt),
      agentExpiryDate: parseDateValue(agent?.expryDt),
      agentAddr: agent?.address || {},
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

/** Mounted only while open, so that each opening loads the member again. */
export default function NewMemberModal(props: MemberFormModalProps) {
  return props.visible ? <OpenMemberModal {...props} /> : null;
}

function OpenMemberModal({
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
    isEdit,
    true,
  );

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

  // Form watches: only registered fields are watched, so a value shown as plain text comes from the detail
  const watchedMemberType = Form.useWatch('memberType', form) as MemberType | undefined;
  const memberType: MemberType = isEdit
    ? (initial.initialValues.memberType as MemberType)
    : watchedMemberType || 'General';
  const isOrganization = memberType === 'Organization';
  const isForeigner = memberType === 'Foreigner';
  const memberGrade =
    (Form.useWatch('memberGrade', form) as MemberGrade | undefined) || 'Temporary';
  const watchedStatus = Form.useWatch('status', form) as MemberStatus | undefined;
  const isLockedReadOnly = isEdit && initial.initialValues.status === 'Locked';
  const statusVal: MemberStatus = isLockedReadOnly ? 'Locked' : watchedStatus || 'Pending Approval';
  const watchedIdCardType = Form.useWatch('idCardType', form) as string | undefined;
  // A foreigner always registers with a passport (no field on the form)
  const idCardType = isForeigner ? 'PSPT' : watchedIdCardType || 'CCCD';
  const legalDocType = (Form.useWatch('legalDocType', form) as string | undefined) || 'B';
  const legalRepIdType = (Form.useWatch('legalRepIdType', form) as string | undefined) || 'CCCD';
  const agentIdType = (Form.useWatch('agentIdType', form) as string | undefined) || 'CCCD';
  const phoneInput = (Form.useWatch('phone', form) as string | undefined) || '';
  const phoneCountry = (Form.useWatch('phoneCountry', form) as string | undefined) || '+84';
  const emailInput = (Form.useWatch('email', form) as string | undefined) || '';
  // Login ID of a new member as the server stores it: the e-mail of an organization, otherwise the phone number, where
  // a Vietnamese number starts with 0
  const phoneLoginId =
    phoneCountry === '+84' && /^[1-9]\d{8,9}$/.test(phoneInput) ? `0${phoneInput}` : phoneInput;
  const newLoginId = isOrganization ? emailInput.trim() : phoneLoginId;
  const sameAsResidence = Boolean(Form.useWatch('sameAsResidence', form));
  const foreignerAddressType =
    (Form.useWatch('foreignerAddressType', form) as 'VN' | 'OVERSEAS' | undefined) || 'VN';
  const selfApplyYn = (Form.useWatch('selfApplyYn', form) as 'Y' | 'N' | undefined) || 'N';

  // A member whose legal representative applied in person has no power of attorney on file
  const isPoaRequired = !(isEdit && selfApplyYn === 'Y');

  // Attachments per section
  const [idFiles, setIdFiles] = useState<UploadedFileItem[]>(initial.idFiles);
  const [corpFiles, setCorpFiles] = useState<UploadedFileItem[]>(initial.corpFiles);
  const [agentFiles, setAgentFiles] = useState<UploadedFileItem[]>(initial.agentFiles);
  const [poaFiles, setPoaFiles] = useState<UploadedFileItem[]>(initial.poaFiles);
  // Document reading (OCR): the document type chosen in the banner and what the last reading said
  const { busy: isReading, read: readOcr } = useOcrJob();
  const [ocrPickedType, setOcrPickedType] = useState<OcrDocType>();
  const [ocrPickedSubtype, setOcrPickedSubtype] = useState<OcrIdSubtype>();
  const [ocrNotes, setOcrNotes] = useState<OcrLine[]>([]);

  // Staff in Charge (2026-11-23): chosen here among the sign-up officer candidates, changeable later
  const currentOfficerEmpNo = apiDetail?.basic?.officerEmpNo || undefined;
  // A re-submitted application may show its former Staff in Charge while nobody is assigned in the new round yet
  const isUnassignedRound = ['RECEIVE', 'ASSIGN'].includes(apiDetail?.basic?.availableAction || '');
  const [staffSearchOpen, setStaffSearchOpen] = useState(false);
  const [pickedStaff, setPickedStaff] = useState<PickedEmployee | null>(null);
  const staffName = (empNo?: string) =>
    empNo === pickedStaff?.empNo ? pickedStaff?.empNm : apiDetail?.basic?.officerNm;
  const assignOfficer = useAssignMemberOfficer();
  const resendTempPassword = useResendTempPassword();
  const approveApplication = useApproveMemberApplication();
  const rejectApplication = useRejectMemberApplication();
  const resubmitApplication = useResubmitPaperApplication();

  // Membership fee: history from the server (one derived row while it keeps none); Register Payment saves at once.
  // A new member has no number yet: its payments wait here (oldest first) and are sent after the registration.
  const feeMbrNo = isEdit && member ? member.memberCode : null;
  const { data: feePayments } = useMemberFeePayments(feeMbrNo);
  const [draftPayments, setDraftPayments] = useState<RegisterMembershipPaymentRequest[]>([]);
  const paymentHistory = isEdit
    ? buildFeeHistoryRows(feePayments, apiDetail?.basic)
    : draftPayments.map((payment, index) => draftFeeRow(payment, index + 1)).reverse();
  const registerPayment = useRegisterMembershipPayment();
  const terminateMembership = useTerminateMembership();
  const [payType, setPayType] = useState<'Paid' | 'Exempt'>('Paid');
  const [payStartDate, setPayStartDate] = useState<dayjs.Dayjs | null>(() =>
    nextPeriodStart(buildFeeHistoryRows(undefined, apiDetail?.basic)),
  );
  const [payDate, setPayDate] = useState<dayjs.Dayjs | null>(dayjs());

  // Register Payment: active members, and Temporary members in Pending Approval / Rejected (2026-11-23)
  const serverGrdCd = (apiDetail?.basic?.mbrGrdCd || '').toUpperCase();
  const serverSttsCd = (apiDetail?.basic?.mbrSttsCd || apiDetail?.mbrSttsCd || '').toUpperCase();
  // Member Process: the Staff in Charge approves or rejects a pending application here. Every other grade or status
  // follows from a payment, a termination or a suspension, so it is listed but cannot be chosen.
  const initialStatus = initial.initialValues.status as MemberStatus;
  const initialGrade = initial.initialValues.memberGrade as MemberGrade;
  const me = useAuthStore((s) => s.user?.usrId);
  const staffInCharge = Form.useWatch('staffInCharge', form) as string | undefined;
  const isPendingApplication = isEdit && initialStatus === 'Pending Approval';
  const canReview = isPendingApplication && !!me && staffInCharge === me;
  const isRejecting = canReview && statusVal === 'Rejected';
  // The applicant on paper has no web re-application: staff uploads the corrected documents here
  const isRejectedPaper =
    isEdit && initialStatus === 'Rejected' && apiDetail?.basic?.mbrJoinChnlCd === 'OFF';
  // A payment or exemption registered before the approval makes the applicant a Full Member at once
  const hasPayment = isEdit
    ? apiDetail?.basic?.mbrshpEndDt ||
      apiDetail?.basic?.mbrshpFeeExmpYn === 'Y' ||
      apiDetail?.basic?.mbrshpPayYn === 'Y'
    : draftPayments.length > 0;
  const approvedGrade: MemberGrade = hasPayment ? 'Full' : 'General';
  const canChoose = canReview || !isEdit;
  // An application rejected before anyone was assigned (former flow) is closed: it cannot get a Staff in Charge
  const isStaffRequired = !(serverSttsCd === 'U' && !currentOfficerEmpNo);
  /**
   * Why Rejected and Active cannot be chosen; an unassigned application says it with the required Staff in Charge. For
   * a rejected paper application: how it returns to Pending Approval.
   */
  const reviewHint =
    isPendingApplication && !canReview && staffInCharge
      ? t('messages.member.form.reviewByStaffOnly')
      : isRejectedPaper
        ? t('messages.member.form.resubmitHint')
        : undefined;
  const gradeOptions = (['Temporary', 'General', 'Full'] as const).map((value) => ({
    label: t(`member.grades.${value}`),
    value,
    disabled:
      !(isEdit && value === initialGrade) &&
      !(canChoose && (value === 'Temporary' || value === approvedGrade)),
  }));
  const statusOptions = (
    isEdit && !isPendingApplication
      ? [initialStatus]
      : isEdit
        ? (['Pending Approval', 'Rejected', 'Active'] as const)
        : (['Pending Approval', 'Active'] as const)
  ).map((value) => ({
    label: t(`member.statuses.${value}`),
    value,
    disabled: value !== initialStatus && !canChoose,
    title: reviewHint,
  }));
  /** Active goes with General / Full Member, the other two with Temporary Member. */
  const handleStatusChange = (value: MemberStatus) => {
    form.setFieldValue('memberGrade', value === 'Active' ? approvedGrade : 'Temporary');
    if (value !== 'Rejected') form.setFieldValue('rejectionReason', '');
  };
  const handleGradeChange = (value: MemberGrade) => {
    if (value !== 'Temporary') form.setFieldValue('status', 'Active');
    else if (statusVal === 'Active') form.setFieldValue('status', 'Pending Approval');
    if (value !== 'Temporary') form.setFieldValue('rejectionReason', '');
  };
  /** Another staff reviews the application: an approval or rejection chosen before is dropped. */
  const handleStaffSelect = (staff: PickedEmployee) => {
    setPickedStaff(staff);
    setStaffSearchOpen(false);
    form.setFieldValue('staffInCharge', staff.empNo);
    form.setFields([{ name: 'staffInCharge', errors: [] }]);
    if (!isPendingApplication || staff.empNo === me) return;
    form.setFieldsValue({ status: initialStatus, memberGrade: initialGrade, rejectionReason: '' });
  };
  // The opening screen may not know these values (Approval Management)
  const channelCd = apiDetail?.basic?.mbrJoinChnlCd;
  const signUpChannel =
    channelCd === 'ON' ? 'Online' : channelCd === 'OFF' ? 'Offline' : member?.signUpChannel || '-';
  const approvalDate =
    isEdit && !isPendingApplication ? parseDateValue(apiDetail?.basic?.aprvDt) : null;
  const isTemporaryApplicant =
    serverGrdCd === 'T' && (serverSttsCd === 'P' || serverSttsCd === 'U');
  const canRegisterPayment =
    !isEdit || (!isLockedReadOnly && (serverSttsCd === 'S' || isTemporaryApplicant));
  // The server ends only the running period of an active Full Member who is not exempt for life
  const canTerminate =
    serverSttsCd === 'S' && serverGrdCd === 'F' && apiDetail?.basic?.mbrshpFeeExmpYn !== 'Y';
  // Effective / reissue date: editable only once the backend stores it (schema/44); otherwise it would be dropped
  const canEditEffectiveDate = isEdit && apiDetail?.corporate?.efctDtEnabled === true;

  // Sync Place of Origin when Same as Place of Residence is checked
  const resAddrWatch = Form.useWatch('resAddr', form);
  useEffect(() => {
    if (sameAsResidence && resAddrWatch) {
      form.setFieldValue('origAddr', { ...resAddrWatch });
    }
  }, [sameAsResidence, resAddrWatch, form]);

  /** Applied by the legal representative: the contact person fields show a copy. */
  const copyLegalRepToAgent = () =>
    form.setFieldsValue({
      agentName: form.getFieldValue('legalRepName'),
      agentIdType: form.getFieldValue('legalRepIdType'),
      agentIdNumber: form.getFieldValue('legalRepIdNumber'),
      agentIssuingAuthority: form.getFieldValue('legalRepIssuingAuthority'),
      agentIssueDate: form.getFieldValue('legalRepIssueDate'),
      agentExpiryDate: form.getFieldValue('legalRepExpiryDate'),
      agentAddr: { ...(form.getFieldValue('legalRepAddr') || {}) },
    });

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

  /**
   * Uploads one file into the next free slot of its section. `current` is the section as the caller knows it (several
   * files of one selection are uploaded one after the other). Resolves with the section afterwards, or null when
   * nothing was uploaded.
   */
  const uploadToSection = async (
    file: File,
    section: DocumentSection,
    current: UploadedFileItem[],
    ask: boolean,
  ): Promise<UploadedFileItem[] | null> => {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXTENSIONS.includes(ext) || file.size > MAX_FILE_BYTES) {
      toast.error(t('messages.member.form.invalidFile'));
      return null;
    }

    const setter = sectionFiles[section][1];
    const passport =
      section === 'id' ? isForeigner || idCardType === 'PSPT' : agentIdType === 'PSPT';
    // Stored files of an edited member are replaced by the first new upload, so only new files count
    const slot = nextDocumentSlot(
      section,
      current.filter((f) => f.slot),
      passport,
    );
    if (!slot) {
      toast.error(t('messages.member.form.sectionFilesFull'));
      return null;
    }

    if (ask && isEdit && current.some((f) => !f.slot)) {
      const confirmed = await new Promise<boolean>((resolve) => {
        dialog.confirm({
          title: t('messages.member.form.replaceDocTitle'),
          content: t('messages.member.form.replaceDocConfirm'),
          onOk: () => resolve(true),
          onCancel: () => resolve(false),
        });
      });
      if (!confirmed) return null;
    }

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
      const item: UploadedFileItem = { fileUnqId: uploaded.fileId, fileNm: file.name, slot, file };
      const keep = (f: UploadedFileItem) => f.slot && f.fileUnqId !== uploaded.replacedFileId;
      setter((prev) => [...prev.filter(keep), item]);
      return [...current.filter(keep), item];
    } catch {
      toast.error(t('messages.member.form.uploadFailed'));
      return null;
    }
  };

  // ── Document reading (OCR) ──────────────────────────────────────────────────
  const ocrDocuments = memberOcrDocuments(currentTypeCd(), selfApplyYn === 'Y');
  const ocrDocType =
    ocrDocuments.find((document) => document.docType === ocrPickedType)?.docType ??
    ocrDocuments[0].docType;
  /** ID type on the form of the person a document belongs to. */
  const idTypeOf = (docType: OcrDocType) =>
    docType === 'LGL_RPRSV_ID_CARD' ? legalRepIdType : isOrganization ? agentIdType : idCardType;
  const ocrSubtype = memberOcrSubtype(
    currentTypeCd(),
    ocrPickedSubtype ?? idSubtypeOf(idTypeOf(ocrDocType)),
  );

  /**
   * Fills the form from the recognized values. `attached`: the document was stored in its section, so the ID type
   * of that section stays as chosen (the files sit in the slots of that type).
   */
  const applyOcr = (job: OcrJob, docType: OcrDocType, attached: boolean): OcrApplied => {
    const type = currentTypeCd();
    const address = (field: string) =>
      (form.getFieldValue(field) as MemberAddressDto | undefined)?.mctpvCd;
    const read = memberOcrValues(job.fields, {
      type,
      docType,
      overseas: foreignerAddressType === 'OVERSEAS',
      nationalities: FOREIGN_NATIONALITIES,
      lockedIdTypes: [
        ...(attached || idFiles.length > 0 ? ['idCardType'] : []),
        ...(attached || agentFiles.length > 0 ? ['agentIdType'] : []),
      ],
      idTypes: { idCardType, agentIdType, legalRepIdType },
      provinces: Object.fromEntries(
        ['resAddr', 'origAddr', 'corpAddr', 'legalRepAddr', 'agentAddr'].map((field) => [
          field,
          address(field),
        ]),
      ),
    });
    const values = { ...read.values };
    if (typeof values.charterCapital === 'string')
      values.charterCapital = formatCapitalVnd(values.charterCapital);
    form.setFieldsValue(values);
    // Applied by the legal representative: the contact person shows a copy
    if (isOrganization && selfApplyYn === 'Y') copyLegalRepToAgent();
    return {
      filled: read.filled,
      check: [
        ...new Set([...ocrReviewLabels(job, memberOcrLabels(type, docType)), ...read.undecided]),
      ],
    };
  };

  /** Reads the documents of one type; the outcome is shown under the banner and as a toast. */
  const readDocument = async (docType: OcrDocType, files: File[], attached: boolean) => {
    const unavailable = t('messages.member.form.ocrUnavailable');
    if (!ocrFilesValid(files)) {
      setOcrNotes([{ tone: 'error', text: t('messages.npl.nplOcrInvalidFile') }]);
      return;
    }
    setOcrNotes([{ tone: 'info', text: t('messages.ocr.reading') }]);
    const idDocument = isIdDocument(docType);
    const outcome = await readOcr(
      {
        screenId: MEMBER_OCR_SCREEN,
        screenType: currentTypeCd(),
        docType,
        docSubtype: idDocument
          ? memberOcrSubtype(
              currentTypeCd(),
              docType === ocrDocType ? ocrSubtype : idSubtypeOf(idTypeOf(docType)),
            )
          : undefined,
        files: idDocument ? idSides(files) : undefined,
      },
      files,
    );
    if (outcome.kind === 'cancelled') return;
    const applied = outcome.kind === 'values' ? applyOcr(outcome.job, docType, attached) : null;
    const notes = ocrLines(outcome, applied, unavailable, t);
    setOcrNotes(notes);
    const [first] = notes;
    if (first?.tone === 'ok') toast.success(first.text);
    else if (first?.tone === 'error') toast.error(first.text);
    else if (first) toast.info(first.text);
  };

  /** Banner: the documents of the chosen type are stored in their section (when they have one), then read. */
  const handleOcrFiles = async (files: File[]) => {
    const section = memberOcrSection(currentTypeCd(), ocrDocType);
    if (!section) {
      await readDocument(ocrDocType, files, false);
      return;
    }
    let current = sectionFiles[section][0];
    const uploaded: File[] = [];
    for (const file of files) {
      const next = await uploadToSection(file, section, current, uploaded.length === 0);
      if (!next) break;
      current = next;
      uploaded.push(file);
    }
    if (uploaded.length > 0) await readDocument(ocrDocType, uploaded, true);
  };

  /** Upload button of a section; the ID and the company document are read as well. */
  const validateAndUpload = async (file: File, section: DocumentSection, isOcrTrigger = false) => {
    const next = await uploadToSection(file, section, sectionFiles[section][0], true);
    if (!next || !isOcrTrigger || (section !== 'id' && section !== 'corp')) return;
    // Both sides of an ID card are read together, front first; a company document page by page
    const files =
      section === 'id'
        ? next
            .filter((f) => f.file)
            .sort((a, b) => Number(a.slot === 'ID_BACK') - Number(b.slot === 'ID_BACK'))
            .flatMap((f) => f.file ?? [])
        : [file];
    await readDocument(SECTION_DOCUMENT[section], files, true);
  };

  const handleMemberTypeChange = (nextType: MemberType) => {
    // The select has changed already: it goes back until the change is confirmed
    form.setFieldValue('memberType', memberType);
    dialog.confirm({
      title: t('messages.member.form.changeMemberTypeTitle'),
      content: t('messages.member.form.changeMemberTypeConfirm'),
      onOk: () => {
        form.setFieldsValue({
          memberType: nextType,
          idCardType: nextType === 'Foreigner' ? 'PSPT' : 'CCCD',
          nationality: nextType === 'General' ? 'VNM' : undefined,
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
    form.setFieldValue('idCardType', idCardType);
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
      copyLegalRepToAgent();
    } else {
      // Back to the stored contact person; the copied legal representative is not one
      const stored = initial.initialValues;
      const keep = stored.selfApplyYn === 'N';
      form.setFieldsValue({
        agentName: keep ? stored.agentName : undefined,
        agentIdType: (keep && stored.agentIdType) || 'CCCD',
        agentIdNumber: keep ? stored.agentIdNumber : undefined,
        agentIssuingAuthority: keep ? stored.agentIssuingAuthority : undefined,
        agentIssueDate: keep ? stored.agentIssueDate : null,
        agentExpiryDate: keep ? stored.agentExpiryDate : null,
        agentAddr: (keep && stored.agentAddr) || {},
      });
    }
    // The stored ID belongs to the stored applicant: a new one uploads their own
    if (isEdit) setAgentFiles(val === initial.initialValues.selfApplyYn ? initial.agentFiles : []);
  };

  // The mail goes to the stored address, so an edited address has to be saved first
  const handleResendTempPassword = () => {
    if (!member) return;
    if (form.getFieldValue('email') !== initial.initialValues.email) {
      toast.error(t('messages.member.form.saveEmailBeforeResend'));
      return;
    }
    resendTempPassword.mutate(member.memberCode, {
      onSuccess: () => toast.success(t('messages.member.detail.tempPasswordSent')),
      onError: () => toast.error(t('messages.member.detail.tempPasswordFailed')),
    });
  };

  const canAddPayment = Boolean(payStartDate && (payType === 'Exempt' || payDate));

  const handleRegisterPayment = async () => {
    if (!payStartDate || !canAddPayment) return;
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
    const request: RegisterMembershipPaymentRequest = {
      payType: payType === 'Exempt' ? 'EXEMPT' : 'PAID',
      periodStartDate: payStartDate.format('YYYY-MM-DD'),
      paymentDate: payType === 'Exempt' ? undefined : payDate?.format('YYYY-MM-DD'),
    };
    const resetInputs = () => {
      setPayType('Paid');
      setPayStartDate(endD.add(1, 'day'));
      setPayDate(dayjs());
    };
    if (!feeMbrNo) {
      setDraftPayments((prev) =>
        [...prev, request].sort((a, b) => a.periodStartDate.localeCompare(b.periodStartDate)),
      );
      if (memberGrade !== 'Temporary') form.setFieldValue('memberGrade', 'Full');
      resetInputs();
      return;
    }
    try {
      await registerPayment.mutateAsync({ mbrNo: feeMbrNo, request });
      if (isTemporaryApplicant) {
        // A Temporary member stays T and becomes Full once its documents pass
        toast.success(t('messages.member.form.paymentRegisteredTemporary'));
      } else {
        toast.success(t('messages.member.form.paymentRegistered'));
        form.setFieldValue('memberGrade', 'Full');
      }
      resetInputs();
    } catch (err) {
      // The server checks the overlap too (MBR016), e.g. when the history was changed in another tab
      toast.error(
        apiErrorCode(err) === MEMBER_FEE_ERRORS.periodOverlap
          ? t('messages.member.form.periodOverlap')
          : errorMessage(err),
      );
    }
  };

  /** Nothing is saved yet: the running period is taken off the list together with the periods entered after it. */
  const handleTerminateDraft = (row: FeeHistoryRow) => {
    const next = draftPayments.slice(0, row.no - 1);
    setDraftPayments(next);
    setPayStartDate(nextPeriodStart(next.map((payment, index) => draftFeeRow(payment, index + 1))));
    if (next.length === 0 && memberGrade === 'Full') form.setFieldValue('memberGrade', 'General');
  };

  const handleTerminate = () => {
    if (!feeMbrNo) return;
    dialog.confirm({
      title: t('messages.member.form.terminateTitle'),
      content: t('messages.member.form.terminateConfirm'),
      okText: t('member.form.terminate'),
      onOk: async () => {
        try {
          await terminateMembership.mutateAsync(feeMbrNo);
          toast.success(t('messages.member.form.membershipTerminated'));
          form.setFieldValue('memberGrade', 'General');
          setPayStartDate(dayjs());
        } catch (err) {
          toast.error(errorMessage(err));
        }
      },
    });
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (isOrganization && isPoaRequired && poaFiles.length === 0) {
        toast.error(t('messages.member.form.poaRequired'));
        return;
      }
      const applicantChanged =
        isEdit && isOrganization && selfApplyYn !== initial.initialValues.selfApplyYn;
      const hasStoredId =
        selfApplyYn === 'Y' && Boolean(apiDetail?.legalRepresentative?.files?.length);
      if (applicantChanged && !hasStoredId && !agentFiles.some((f) => f.slot)) {
        toast.error(t('messages.member.form.applicantIdRequired'));
        return;
      }

      if (!isEdit) {
        const payload: CreateMemberRequest & { mbrFaxNo?: string } = {
          mbrTypeCd: currentTypeCd(),
          mbrGrdCd: values.memberGrade === 'Temporary' ? 'T' : 'G',
          sgdnMbrCd: values.sgdnMbrCd?.trim() || undefined,
          trmsAgreDmy: values.termsAgreementDate?.format('DDMMYYYY'),
          regSessionId: documentSession.current?.id,
          lgnId: newLoginId,
          intlTelnoNtnNo: values.phoneCountry || '+84',
          mbrTelno: values.phone,
          mbrFaxNo: values.fax || undefined,
          mbrEmlAddr: values.email,
          mbrNm: isOrganization ? values.companyName : values.fullName,
          contact: { phoneNumber: values.phone, email: values.email },
          account: { loginId: newLoginId },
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
                    permanentAddress: toAddressRequest(values.agentAddr),
                  },
                },
              }
            : {
                ntnCd: isForeigner ? values.nationality : 'VNM',
                uiiSeCd: idCardType,
                cccdNo: idCardType === 'CCCD' ? values.idNumber : undefined,
                ppNo: idCardType === 'PSPT' ? values.idNumber : undefined,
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
                    documentType: idCardType,
                    documentNumber: values.idNumber,
                    issuePlace: values.issuingAuthority,
                    issueDate: values.issueDate?.format('YYYY-MM-DD'),
                    expiryDate: values.expiryDate?.format('YYYY-MM-DD'),
                    attachments: toDocumentAttachments(idFiles),
                  },
                  // Vietnamese individual: the server keeps the second address as the place of origin
                  ...(isForeigner
                    ? {}
                    : {
                        permanentAddress: toAddressRequest(values.resAddr),
                        temporaryAddress: values.sameAsResidence
                          ? undefined
                          : toAddressRequest(values.origAddr),
                      }),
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
        if (created?.mbrNo) await saveDraftPayments(created.mbrNo);
        // Not received yet: the server receives the application and hands it to the officer at once
        if (created?.mbrNo && values.staffInCharge)
          await saveOfficer(created.mbrNo, values.staffInCharge);
      } else if (member) {
        // Files uploaded in this popup replace the stored document; they are sent with the session.
        // `regSessionId` and `dlgtUiiExprDmy` are not in the generated types yet (regenerate with `pnpm api:generate`).
        const newFiles = [idFiles, corpFiles, agentFiles, poaFiles].flat().filter((f) => f.slot);
        const hasNewFiles = newFiles.length > 0;
        const storedId = (list: UploadedFileItem[], idx = 0) =>
          list[idx]?.slot ? undefined : list[idx]?.fileUnqId;
        const payload: UpdateMemberRequest & {
          regSessionId?: string;
          dlgtUiiExprDmy?: string;
          mbrFaxNo?: string;
        } = {
          regSessionId: hasNewFiles ? documentSession.current?.id : undefined,
          // Empty string clears the stored code
          sgdnMbrCd: values.sgdnMbrCd?.trim() ?? '',
          trmsAgreDmy: values.termsAgreementDate?.format('DDMMYYYY'),
          mbrNm: isOrganization ? values.companyName : values.fullName,
          intlTelnoNtnNo: values.phoneCountry || '+84',
          mbrTelno: values.phone,
          // Empty string clears the stored number
          mbrFaxNo: values.fax ?? '',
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
                // Applied by the legal representative: the fields only show a copy, there is no contact person
                ...(selfApplyYn === 'Y'
                  ? {}
                  : {
                      mndtrNm: values.agentName,
                      dlgtUiiSeCd: values.agentIdType,
                      dlgtUiiNo: values.agentIdNumber,
                      dlgtUiiIssuInstNm: values.agentIssuingAuthority,
                      dlgtUiiIssuDmy: values.agentIssueDate?.format('DDMMYYYY'),
                      dlgtUiiExprDmy: values.agentExpiryDate?.format('DDMMYYYY'),
                      dlgtMctpvCd: values.agentAddr?.mctpvCd,
                      dlgtDistCd: values.agentAddr?.distCd,
                      dlgtDaddr: values.agentAddr?.daddr,
                    }),
                evdncAtchFile: storedId(corpFiles),
                dlgtEvdncAtchFile: storedId(agentFiles),
                dlgtAtchFileId: storedId(poaFiles),
                organization: {
                  representativeMode: selfApplyYn === 'Y' ? 'LEGAL_REP' : 'AUTHORIZED',
                  ...(hasNewFiles
                    ? {
                        registrationDocument: { attachments: toDocumentAttachments(corpFiles) },
                        authorizationDocument: { attachments: toDocumentAttachments(poaFiles) },
                        authorizedRepresentative: {
                          fullName: values.agentName,
                          identityDocument: {
                            documentType: values.agentIdType,
                            attachments: toDocumentAttachments(agentFiles),
                          },
                        },
                      }
                    : {}),
                },
              }
            : {
                brdt: values.dateOfBirth?.format('DDMMYYYY'),
                gndrCd: values.gender,
                ntnCd: isForeigner ? values.nationality : 'VNM',
                uiiSeCd: idCardType,
                cccdNo: idCardType === 'CCCD' ? values.idNumber : undefined,
                cmndNo: idCardType === 'CMND' ? values.idNumber : undefined,
                ppNo: idCardType === 'PSPT' ? values.idNumber : undefined,
                uiiIssuInstNm: values.issuingAuthority,
                uiiIssuDmy: values.issueDate?.format('DDMMYYYY'),
                uiiExpryDmy: values.expiryDate?.format('DDMMYYYY'),
                mctpvCd: values.resAddr?.mctpvCd,
                distCd: values.resAddr?.distCd,
                mbrDaddr1:
                  foreignerAddressType === 'OVERSEAS'
                    ? values.overseasAddress
                    : values.resAddr?.daddr,
                // Vietnamese individual: the residence is also the permanent address (same as the user web).
                // Foreigner: the detail reads the overseas address from the permanent one, the residence in
                // Vietnam from address line 2 when the member signed up on the user web.
                ...(isForeigner
                  ? foreignerAddressType === 'OVERSEAS'
                    ? { prmntDaddr: values.overseasAddress }
                    : { mbrDaddr2: values.resAddr?.daddr }
                  : {
                      prmntMctpvCd: values.resAddr?.mctpvCd,
                      prmntDistCd: values.resAddr?.distCd,
                      prmntDaddr: values.resAddr?.daddr,
                      orgnlMctpvCd: values.origAddr?.mctpvCd,
                      orgnlDistCd: values.origAddr?.distCd,
                      orgnlDaddr: values.origAddr?.daddr,
                    }),
                file1UnqId: storedId(idFiles, 0),
                file2UnqId: storedId(idFiles, 1),
                ...(hasNewFiles
                  ? {
                      individual: {
                        identityDocument: {
                          documentType: idCardType,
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
        // Before the officer change: afterwards the application may belong to somebody else
        if (isRejectedPaper && hasNewFiles)
          await saveResubmission(
            member.memberCode,
            newFiles.flatMap((f) => (f.file ? [f.file] : [])),
          );
        // Changed only after the member update succeeded; the new officer gets an e-mail
        const officerSaved =
          !values.staffInCharge ||
          (values.staffInCharge === currentOfficerEmpNo && !isUnassignedRound) ||
          (await saveOfficer(member.memberCode, values.staffInCharge));
        // After the assignment: only the Staff in Charge may approve or reject
        if (canReview && officerSaved && values.status !== initialStatus) {
          await saveReview(
            member.memberCode,
            values.status === 'Rejected' ? values.rejectionReason : undefined,
          );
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

  /** Oldest period first. The member is registered already: a refused payment is reported, not thrown. */
  const saveDraftPayments = async (mbrNo: string) => {
    try {
      for (const request of draftPayments) await registerPayment.mutateAsync({ mbrNo, request });
    } catch (err) {
      toast.error(t('messages.member.form.paymentNotRegistered', { error: errorMessage(err) }));
    }
  };

  /** The member itself is saved already: a refused resubmission is reported, not thrown. */
  const saveResubmission = async (mbrNo: string, files: File[]) => {
    try {
      await resubmitApplication.mutateAsync({ mbrNo, files });
      toast.success(t('messages.member.form.applicationResubmitted'));
    } catch (err) {
      toast.error(t('messages.member.form.resubmitFailed', { error: errorMessage(err) }));
    }
  };

  /** The member itself is saved already: a refused officer change is reported, not thrown. */
  const saveOfficer = async (mbrNo: string, assigneeEmpNo: string) => {
    try {
      await assignOfficer.mutateAsync({ mbrNo, assigneeEmpNo });
      toast.success(t('messages.member.form.officerChanged'));
      return true;
    } catch (err) {
      toast.error(t('messages.member.form.officerChangeFailed', { error: errorMessage(err) }));
      return false;
    }
  };

  /**
   * Approves the application, or rejects it with `reason`. Reported like the officer change: the other values of the
   * member are saved already.
   */
  const saveReview = async (mbrNo: string, reason?: string) => {
    const rejecting = reason !== undefined;
    try {
      if (rejecting) await rejectApplication.mutateAsync({ mbrNo, reason: reason.trim() });
      else await approveApplication.mutateAsync(mbrNo);
      toast.success(
        t(
          rejecting
            ? 'messages.member.form.applicationRejected'
            : 'messages.member.form.applicationApproved',
        ),
      );
    } catch (err) {
      const error = errorMessage(err);
      toast.error(
        rejecting
          ? t('messages.member.form.rejectFailed', { error })
          : t('messages.member.form.approveFailed', { error }),
      );
    }
  };

  const payEndDate = payStartDate ? payStartDate.add(1, 'year').subtract(1, 'day') : null;

  return (
    <>
      <Popup
        open={visible}
        onCancel={handleClose}
        width={1200}
        title={isEdit ? t('member.form.editTitle') : t('member.form.registerTitle')}
        footer={null}
      >
        <div className={styles.modalContent}>
          <div className={styles.modalHeaderRow}>
            <h1 className={styles.modalTitle}>
              {isEdit ? t('member.form.editTitle') : t('member.form.registerTitle')}
            </h1>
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
                {/* AI OCR Auto-fill Banner */}
                {!isLockedReadOnly && (
                  <div className={styles.ocrBanner}>
                    <span className={styles.ocrIcon}>
                      <img src={aiEditSpark} alt="" width={16} height={16} />
                    </span>
                    <div className={styles.ocrTextGroup}>
                      <span className={styles.ocrTitle}>{t('member.form.ocr.title')}</span>
                      <span>{t('member.form.ocr.description')}</span>
                    </div>
                    <AppSelect<OcrDocType>
                      className={styles.ocrSelect}
                      aria-label={t('member.form.ocr.documentType')}
                      value={ocrDocType}
                      disabled={isReading || isUploading}
                      options={ocrDocuments.map((document) => ({
                        value: document.docType,
                        label: document.label,
                      }))}
                      onChange={(value) => setOcrPickedType(value)}
                    />
                    {isIdDocument(ocrDocType) && !isForeigner && (
                      <AppSelect<OcrIdSubtype>
                        className={styles.ocrSubtype}
                        aria-label={t('member.form.ocr.idDocumentType')}
                        value={ocrSubtype}
                        disabled={isReading || isUploading}
                        options={ID_SUBTYPES.map(({ value }) => ({
                          value,
                          label:
                            value === 'UNKN'
                              ? t('member.form.ocr.autoDetect')
                              : value === 'PSPT'
                                ? t('member.form.passport')
                                : value,
                        }))}
                        onChange={(value) => setOcrPickedSubtype(value)}
                      />
                    )}
                    <Upload
                      multiple
                      showUploadList={false}
                      accept=".jpg,.jpeg,.png,.pdf"
                      disabled={isReading || isUploading}
                      beforeUpload={(file, selected) => {
                        // Once for the whole selection: the files of one document are read together
                        if (file === selected[0]) void handleOcrFiles(selected);
                        return false;
                      }}
                    >
                      <ActionButton loading={isUploading || isReading}>
                        {t('member.form.ocr.attachDocument')}
                      </ActionButton>
                    </Upload>
                  </div>
                )}
                {!isLockedReadOnly && ocrNotes.length > 0 && (
                  <div className={styles.ocrNotes}>
                    {ocrNotes.map((note) => (
                      <div key={`${note.tone}:${note.text}`} className={OCR_NOTE_CLASS[note.tone]}>
                        {note.text}
                      </div>
                    ))}
                  </div>
                )}

                {/* ── 1. Basic Information ────────────────────────────────────── */}
                <div className={styles.section}>
                  <div className={styles.sectionHeader}>
                    <span className={styles.sectionBadge}>1</span>
                    <span className={styles.sectionTitle}>{t('member.form.basicInformation')}</span>
                  </div>
                  <div className={styles.tableContainer}>
                    <table className={styles.detailTable}>
                      <FormColumns />
                      <tbody>
                        <tr>
                          <td className={styles.labelCell}>{t('member.columns.memberCode')}</td>
                          <td className={styles.valueCell}>
                            {isEdit ? (
                              member?.memberCode || '-'
                            ) : (
                              <span className={styles.autoText}>
                                {t('member.form.assignedOnRegistration')}
                              </span>
                            )}
                          </td>
                          <td className={styles.labelCell}>{t('member.columns.sgdnMemberCode')}</td>
                          <td className={styles.valueCell}>
                            <Form.Item
                              name="sgdnMbrCd"
                              className={styles.formItemCompact}
                              rules={[
                                {
                                  pattern: /^\s*[A-Za-z0-9._/-]{1,10}\s*$/,
                                  message: t('messages.member.form.sgdnFormat'),
                                },
                              ]}
                            >
                              <TextInput />
                            </Form.Item>
                          </td>
                          <td className={styles.labelCell}>
                            {t('member.columns.memberType')}
                            <span className={styles.requiredMark}>*</span>
                          </td>
                          <td className={styles.valueCell}>
                            {isEdit ? (
                              <span>{t(`member.types.${memberType}`)}</span>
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
                                    { label: t('member.types.General'), value: 'General' },
                                    { label: t('member.types.Foreigner'), value: 'Foreigner' },
                                    {
                                      label: t('member.types.Organization'),
                                      value: 'Organization',
                                    },
                                  ]}
                                />
                              </Form.Item>
                            )}
                          </td>
                        </tr>
                        <tr>
                          <td className={styles.labelCell}>
                            {t('member.columns.memberGrade')}
                            <span className={styles.requiredMark}>*</span>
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
                                onChange={(val) => handleGradeChange(val as MemberGrade)}
                                options={gradeOptions}
                              />
                            </Form.Item>
                          </td>
                          <td className={styles.labelCell}>
                            {t('member.columns.status')}
                            <span className={styles.requiredMark}>*</span>
                          </td>
                          <td className={styles.valueCell}>
                            {isLockedReadOnly ? (
                              <span className={`${styles.statusLabel} ${styles.statusLocked}`}>
                                {t('member.statuses.Locked')}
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
                                extra={reviewHint}
                              >
                                <AppSelect
                                  onChange={(val) => handleStatusChange(val as MemberStatus)}
                                  options={statusOptions}
                                />
                              </Form.Item>
                            )}
                          </td>
                          <td className={styles.labelCell}>{t('member.columns.signUpChannel')}</td>
                          <td className={styles.valueCell}>
                            {!isEdit
                              ? t('member.list.channels.Offline')
                              : signUpChannel === '-'
                                ? '-'
                                : t(`member.list.channels.${signUpChannel}`)}
                          </td>
                        </tr>
                        <tr>
                          <td className={styles.labelCell}>{t('member.columns.approvalDate')}</td>
                          <td className={styles.valueCell}>
                            {memberGrade === 'Temporary' ? (
                              '-'
                            ) : approvalDate ? (
                              approvalDate.format('DD-MM-YYYY')
                            ) : (
                              <span className={styles.autoText}>
                                {t('member.form.assignedOnApproval')}
                              </span>
                            )}
                          </td>
                          <td className={styles.labelCell}>
                            {t('member.form.termsAgreementDate')}
                            <span className={styles.requiredMark}>*</span>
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
                                format="DD-MM-YYYY"
                                placeholder="DD-MM-YYYY"
                                className="w-full"
                                disabledDate={(d) => d.isAfter(dayjs(), 'day')}
                              />
                            </Form.Item>
                          </td>
                          <td className={styles.labelCell}>
                            {t('member.columns.staffInCharge')}
                            {isStaffRequired && <span className={styles.requiredMark}>*</span>}
                          </td>
                          <td className={styles.valueCell}>
                            {/* Saved through the assignee API after the member itself (officer gets an e-mail) */}
                            <Form.Item
                              name="staffInCharge"
                              className={styles.formItemCompact}
                              rules={[
                                {
                                  required: isStaffRequired,
                                  message: t('messages.member.form.officerRequired'),
                                },
                              ]}
                            >
                              <StaffField
                                nameOf={staffName}
                                disabled={isLockedReadOnly}
                                onSearch={() => setStaffSearchOpen(true)}
                              />
                            </Form.Item>
                          </td>
                        </tr>
                        {statusVal === 'Rejected' && (
                          <tr>
                            <td className={styles.labelCell}>
                              {t('member.form.rejectionReason')}
                              <span className={styles.requiredMark}>*</span>
                            </td>
                            <td className={styles.valueCell} colSpan={5}>
                              <Form.Item
                                name="rejectionReason"
                                className={styles.formItemCompact}
                                rules={[
                                  {
                                    required: isRejecting,
                                    whitespace: isRejecting,
                                    message: t('messages.member.form.rejectionReasonRequired'),
                                  },
                                ]}
                              >
                                <TextArea
                                  disabled={!isRejecting}
                                  autoSize={{ minRows: 1, maxRows: 6 }}
                                  maxLength={500}
                                />
                              </Form.Item>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* ── 2. Membership Information ───────────────────────────────── */}
                <div className={styles.section}>
                  <div className={styles.sectionHeader}>
                    <span className={styles.sectionBadge}>2</span>
                    <span className={styles.sectionTitle}>
                      {t('member.form.membershipInformation')}
                    </span>
                  </div>

                  {isEdit && !isLockedReadOnly && !canRegisterPayment && (
                    <div className={styles.emptyHistory}>
                      {t('messages.member.form.cannotRegisterPaymentHint')}
                    </div>
                  )}
                  {canRegisterPayment && (
                    <>
                      <div className={styles.subHeaderRow}>
                        <span className={styles.subSectionTitle}>
                          {t('member.form.registerPayment')}
                        </span>
                        <ActionButton
                          className="ml-auto"
                          disabled={!canAddPayment || registerPayment.isPending}
                          onClick={() => void handleRegisterPayment()}
                        >
                          {t('member.form.registerPayment')}
                        </ActionButton>
                      </div>
                      <div className={styles.tableContainer}>
                        <table className={styles.detailTable}>
                          <FormColumns />
                          <tbody>
                            <tr>
                              <td className={styles.labelCell}>{t('member.form.paymentType')}</td>
                              <td className={styles.valueCell}>
                                <AppRadio.Group
                                  value={payType}
                                  onChange={(e) => setPayType(e.target.value)}
                                  options={[
                                    { label: t('member.memberships.Paid'), value: 'Paid' },
                                    { label: t('member.memberships.Exempt'), value: 'Exempt' },
                                  ]}
                                />
                              </td>
                              <td className={styles.labelCell}>
                                {t('member.form.membershipPeriod')}
                              </td>
                              <td className={styles.valueCell} colSpan={3}>
                                <div className={styles.inlineGroup}>
                                  <AppDatePicker
                                    format="DD-MM-YYYY"
                                    placeholder="DD-MM-YYYY"
                                    value={payStartDate}
                                    onChange={setPayStartDate}
                                  />
                                  <span>~</span>
                                  <AppDatePicker
                                    format="DD-MM-YYYY"
                                    placeholder="DD-MM-YYYY"
                                    value={payEndDate}
                                    disabled
                                  />
                                </div>
                              </td>
                            </tr>
                            <tr>
                              <td className={styles.labelCell}>{t('member.form.paymentDate')}</td>
                              <td className={styles.valueCell}>
                                <AppDatePicker
                                  format="DD-MM-YYYY"
                                  placeholder="DD-MM-YYYY"
                                  value={payType === 'Exempt' ? null : payDate}
                                  disabled={payType === 'Exempt'}
                                  onChange={setPayDate}
                                  className="w-full"
                                />
                              </td>
                              <td className={styles.blankCell} colSpan={4} />
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}

                  <div className={styles.subSectionTitle}>{t('member.form.paymentHistory')}</div>
                  <div className={styles.tableContainer}>
                    <table className={styles.historyTable}>
                      <thead>
                        <tr>
                          <th className="w-[80px]">{t('member.columns.no')}</th>
                          <th className="w-[135px]">{t('member.form.paymentType')}</th>
                          <th>{t('member.form.membershipPeriod')}</th>
                          <th className="w-[130px]">{t('member.form.paymentDate')}</th>
                          <th className="w-[130px]">{t('member.form.actions')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paymentHistory.map((row) => (
                          <tr key={row.no}>
                            <td className="text-center">{row.no}</td>
                            <td>{t(`member.memberships.${row.type}`)}</td>
                            <td>
                              <span className={row.isCurrent ? 'font-semibold' : undefined}>
                                {`${row.startDate} ~ ${row.endDate}`}
                              </span>
                              {row.isCurrent && (
                                <span className={styles.currentBadge}>
                                  {t('member.form.currentPeriod')}
                                </span>
                              )}
                            </td>
                            <td className="text-center">{row.paymentDate}</td>
                            <td className="text-center">
                              {!isEdit && row.isCurrent && (
                                <ActionButton onClick={() => handleTerminateDraft(row)}>
                                  {t('member.form.terminate')}
                                </ActionButton>
                              )}
                              {isEdit && row.isCurrent && canTerminate && (
                                <ActionButton
                                  disabled={terminateMembership.isPending}
                                  onClick={handleTerminate}
                                >
                                  {t('member.form.terminate')}
                                </ActionButton>
                              )}
                            </td>
                          </tr>
                        ))}
                        {paymentHistory.length === 0 && (
                          <tr>
                            <td colSpan={5} className="text-center">
                              {t('messages.member.form.noMembershipHistory')}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* ── 3. Account Information ──────────────────────────────────── */}
                <div className={styles.section}>
                  <div className={styles.sectionHeader}>
                    <span className={styles.sectionBadge}>3</span>
                    <span className={styles.sectionTitle}>
                      {isOrganization
                        ? t('member.form.accountInformationContact')
                        : t('member.form.accountInformation')}
                    </span>
                    {isEdit && apiDetail?.basic?.tempPasswordResendable && (
                      <ActionButton
                        intent="quaternary"
                        appearance="outlined"
                        size="small"
                        className="ml-auto"
                        loading={resendTempPassword.isPending}
                        onClick={handleResendTempPassword}
                      >
                        {t('member.form.resendTempPassword')}
                      </ActionButton>
                    )}
                  </div>
                  <div className={styles.tableContainer}>
                    <table className={styles.detailTable}>
                      <FormColumns />
                      <tbody>
                        <tr>
                          <td className={styles.labelCell}>{t('member.columns.loginId')}</td>
                          <td className={styles.valueCell}>
                            <TextInput
                              readOnly
                              value={
                                isEdit
                                  ? apiDetail?.account?.lgnId || member?.loginId || '-'
                                  : newLoginId
                              }
                            />
                          </td>
                          <td className={styles.labelCell}>
                            {t('member.columns.phone')}
                            <span className={styles.requiredMark}>*</span>
                          </td>
                          <td className={styles.valueCell}>
                            <div className={`${styles.inlineGroup} w-full`}>
                              <Form.Item name="phoneCountry" className={styles.formItemCompact}>
                                <AppSelect
                                  className="w-[85px]!"
                                  options={[
                                    { label: '+84', value: '+84' },
                                    { label: '+82', value: '+82' },
                                    { label: '+1', value: '+1' },
                                  ]}
                                />
                              </Form.Item>
                              <Form.Item
                                name="phone"
                                className={`${styles.formItemCompact} flex-1`}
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
                            {isOrganization
                              ? t('member.form.representativeEmail')
                              : t('member.form.emailAddress')}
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
                        <tr>
                          <td className={styles.labelCell}>{t('member.form.faxNumber')}</td>
                          <td className={styles.valueCell}>
                            <Form.Item
                              name="fax"
                              className={styles.formItemCompact}
                              rules={[
                                {
                                  pattern: /^\d{8,15}$/,
                                  message: t('messages.member.form.faxInvalid'),
                                },
                              ]}
                            >
                              <TextInput
                                maxLength={15}
                                onChange={(e) => {
                                  form.setFieldValue('fax', e.target.value.replace(/\D/g, ''));
                                }}
                              />
                            </Form.Item>
                          </td>
                          <td className={styles.labelCell} />
                          <td className={styles.valueCell} />
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* ── Individual / Foreigner Sections ─────────────────────────── */}
                {!isOrganization ? (
                  <>
                    <div className={styles.section}>
                      <div className={styles.sectionHeader}>
                        <span className={styles.sectionBadge}>4</span>
                        <span className={styles.sectionTitle}>
                          {t('member.form.idCardInformation')}
                        </span>
                      </div>
                      <div className={styles.tableContainer}>
                        <table className={styles.detailTable}>
                          <FormColumns />
                          <tbody>
                            <tr>
                              <td className={styles.labelCell}>
                                {t('member.form.fullName')}
                                <span className={styles.requiredMark}>*</span>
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
                                {t('member.form.dateOfBirth')}
                                <span className={styles.requiredMark}>*</span>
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
                                    {
                                      validator: (_, value?: dayjs.Dayjs | null) =>
                                        value?.isAfter(dayjs().subtract(18, 'year'), 'day')
                                          ? Promise.reject(
                                              new Error(t('messages.member.form.dobUnderage')),
                                            )
                                          : Promise.resolve(),
                                    },
                                  ]}
                                >
                                  <AppDatePicker
                                    format="DD-MM-YYYY"
                                    placeholder="DD-MM-YYYY"
                                    className="w-full"
                                  />
                                </Form.Item>
                              </td>
                              <td className={styles.labelCell}>
                                {t('member.form.gender')}
                                <span className={styles.requiredMark}>*</span>
                              </td>
                              <td className={styles.valueCell}>
                                <Form.Item
                                  name="gender"
                                  className={styles.formItemCompact}
                                  rules={[
                                    {
                                      required: true,
                                      message: t('messages.member.form.genderRequired'),
                                    },
                                  ]}
                                >
                                  <AppRadio.Group
                                    options={[
                                      { label: t('member.form.male'), value: 'M' },
                                      { label: t('member.form.female'), value: 'F' },
                                    ]}
                                  />
                                </Form.Item>
                              </td>
                            </tr>
                            <tr>
                              <td className={styles.labelCell}>
                                {t('member.form.nationality')}
                                <span className={styles.requiredMark}>*</span>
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
                                      placeholder={t('member.form.select')}
                                      options={FOREIGN_NATIONALITIES.map((code) => ({
                                        label: t(`member.form.nationalities.${code}`),
                                        value: code,
                                      }))}
                                    />
                                  </Form.Item>
                                ) : (
                                  <TextInput readOnly value={t('member.form.vietnamese')} />
                                )}
                              </td>
                              <td className={styles.labelCell}>
                                {t('member.form.idCardType')}
                                <span className={styles.requiredMark}>*</span>
                              </td>
                              <td className={styles.valueCell}>
                                {isForeigner ? (
                                  <AppRadio.Group
                                    value="PSPT"
                                    options={[
                                      { label: 'CCCD', value: 'CCCD', disabled: true },
                                      { label: 'CMND', value: 'CMND', disabled: true },
                                      { label: t('member.form.passport'), value: 'PSPT' },
                                    ]}
                                  />
                                ) : (
                                  <Form.Item name="idCardType" className={styles.formItemCompact}>
                                    <AppRadio.Group
                                      onChange={(e) => handleIdCardTypeChange(e.target.value)}
                                      options={[
                                        { label: 'CCCD', value: 'CCCD' },
                                        { label: 'CMND', value: 'CMND' },
                                        { label: t('member.form.passport'), value: 'PSPT' },
                                      ]}
                                    />
                                  </Form.Item>
                                )}
                              </td>

                              <td className={styles.labelCell}>
                                {t('member.form.idCardNumber')}
                                <span className={styles.requiredMark}>*</span>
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
                                        if (idCardType === 'PSPT' && !/^[A-Za-z0-9]+$/.test(val)) {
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
                                {t('member.form.issuingAuthority')}
                                <span className={styles.requiredMark}>*</span>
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
                                {t('member.form.issueDate')}
                                <span className={styles.requiredMark}>*</span>
                              </td>
                              <td
                                className={styles.valueCell}
                                colSpan={idCardType === 'CMND' ? 3 : 1}
                              >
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
                                    format="DD-MM-YYYY"
                                    placeholder="DD-MM-YYYY"
                                    className="w-full"
                                  />
                                </Form.Item>
                              </td>
                              {idCardType !== 'CMND' && (
                                <>
                                  <td className={styles.labelCell}>
                                    {t('member.form.expiryDate')}
                                    <span className={styles.requiredMark}>*</span>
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
                                        format="DD-MM-YYYY"
                                        placeholder="DD-MM-YYYY"
                                        className="w-full"
                                      />
                                    </Form.Item>
                                  </td>
                                </>
                              )}
                            </tr>
                          </tbody>
                        </table>
                      </div>
                      <AttachmentBlock
                        files={idFiles}
                        guideText={
                          idCardType === 'PSPT'
                            ? t('messages.member.form.passportGuide')
                            : t('messages.member.form.idCardGuide')
                        }
                        disabled={isLockedReadOnly}
                        uploading={isUploading}
                        onUpload={(f) => validateAndUpload(f, 'id', true)}
                        onRemove={(idx) => handleRemoveFile('id', idx)}
                        onOpen={handleOpenAttachment}
                      />
                    </div>

                    <div className={styles.section}>
                      <div className={styles.sectionHeader}>
                        <span className={styles.sectionBadge}>5</span>
                        <span className={styles.sectionTitle}>
                          {t('member.form.addressInformation')}
                        </span>
                      </div>

                      {isForeigner ? (
                        <>
                          <div className="mb-2">
                            <Form.Item
                              name="foreignerAddressType"
                              className={styles.formItemCompact}
                            >
                              <AppRadio.Group
                                onChange={() => {
                                  form.setFieldsValue({ resAddr: {}, overseasAddress: '' });
                                }}
                                options={[
                                  { label: t('member.form.vietnamAddress'), value: 'VN' },
                                  { label: t('member.form.overseasAddress'), value: 'OVERSEAS' },
                                ]}
                              />
                            </Form.Item>
                          </div>
                          {foreignerAddressType === 'VN' ? (
                            <>
                              <div className={styles.subSectionTitle}>
                                {t('member.form.vietnamAddress')}
                              </div>
                              <div className={styles.tableContainer}>
                                <table className={styles.detailTable}>
                                  <FormColumns />
                                  <tbody>
                                    <CascadedAddressRows
                                      form={form}
                                      prefix="resAddr"
                                      disabled={isLockedReadOnly}
                                    />
                                  </tbody>
                                </table>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className={styles.subSectionTitle}>
                                {t('member.form.overseasAddress')}
                              </div>
                              <div className={styles.tableContainer}>
                                <table className={styles.detailTable}>
                                  <FormColumns />
                                  <tbody>
                                    <tr>
                                      <td className={styles.labelCell}>
                                        {t('member.form.address')}
                                        <span className={styles.requiredMark}>*</span>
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
                                          <TextInput
                                            placeholder={t(
                                              'member.form.overseasAddressPlaceholder',
                                            )}
                                          />
                                        </Form.Item>
                                      </td>
                                    </tr>
                                  </tbody>
                                </table>
                              </div>
                            </>
                          )}
                        </>
                      ) : idCardType === 'PSPT' ? (
                        <>
                          <div className={styles.subSectionTitle}>
                            {t('member.form.placeOfOrigin')}
                          </div>
                          <div className={styles.tableContainer}>
                            <table className={styles.detailTable}>
                              <FormColumns />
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
                        </>
                      ) : (
                        <>
                          <div className={styles.subSectionTitle}>
                            {t('member.form.placeOfResidence')}
                          </div>
                          <div className={styles.tableContainer}>
                            <table className={styles.detailTable}>
                              <FormColumns />
                              <tbody>
                                <CascadedAddressRows
                                  form={form}
                                  prefix="resAddr"
                                  disabled={isLockedReadOnly}
                                />
                              </tbody>
                            </table>
                          </div>

                          <div className={styles.subHeaderRow}>
                            <span className={styles.subSectionTitle}>
                              {t('member.form.placeOfOrigin')}
                            </span>
                            <Form.Item
                              name="sameAsResidence"
                              valuePropName="checked"
                              className={styles.formItemCompact}
                            >
                              <AppCheckbox disabled={isLockedReadOnly}>
                                {t('member.form.sameAsResidence')}
                              </AppCheckbox>
                            </Form.Item>
                          </div>
                          <div className={styles.tableContainer}>
                            <table className={styles.detailTable}>
                              <FormColumns />
                              <tbody>
                                <CascadedAddressRows
                                  form={form}
                                  prefix="origAddr"
                                  disabled={isLockedReadOnly || sameAsResidence}
                                  // Older members have no origin on file: other edits must still be saved
                                  optional={isEdit && !apiDetail?.originAddress}
                                />
                              </tbody>
                            </table>
                          </div>
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  /* ── Organization Sections ─────────────────────────────────── */
                  <>
                    <div className={styles.section}>
                      <div className={styles.sectionHeader}>
                        <span className={styles.sectionBadge}>4</span>
                        <span className={styles.sectionTitle}>
                          {t('member.form.companyInformation')}
                        </span>
                      </div>
                      <div className={styles.tableContainer}>
                        <table className={styles.detailTable}>
                          <FormColumns />
                          <tbody>
                            <tr>
                              <td className={styles.labelCell}>
                                {t('member.columns.companyName')}
                                <span className={styles.requiredMark}>*</span>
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
                                {t('member.form.charterCapital')}
                                <span className={styles.requiredMark}>*</span>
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
                                {t('member.form.legalDocumentType')}
                                <span className={styles.requiredMark}>*</span>
                              </td>
                              <td className={styles.valueCell}>
                                <Form.Item name="legalDocType" className={styles.formItemCompact}>
                                  <AppRadio.Group
                                    options={[
                                      { label: t('member.form.businessCertificate'), value: 'B' },
                                      { label: t('member.form.investmentCertificate'), value: 'I' },
                                    ]}
                                  />
                                </Form.Item>
                              </td>
                            </tr>
                            <tr>
                              <td className={styles.labelCell}>
                                {t('member.form.enterpriseCode')}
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
                                {t('member.form.issuingAuthority')}
                                <span className={styles.requiredMark}>*</span>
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
                                {t('member.form.issueDate')}
                                <span className={styles.requiredMark}>*</span>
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
                                    format="DD-MM-YYYY"
                                    placeholder="DD-MM-YYYY"
                                    className="w-full"
                                  />
                                </Form.Item>
                              </td>
                            </tr>
                            {canEditEffectiveDate && (
                              <tr>
                                <td className={styles.labelCell}>
                                  {t('member.form.effectiveDate')}
                                </td>
                                <td className={styles.valueCell} colSpan={5}>
                                  <Form.Item
                                    name="corpEffectiveDate"
                                    className={styles.formItemCompact}
                                  >
                                    <AppDatePicker
                                      format="DD-MM-YYYY"
                                      placeholder="DD-MM-YYYY"
                                      className="w-full"
                                    />
                                  </Form.Item>
                                </td>
                              </tr>
                            )}
                            {legalDocType === 'I' && (
                              <tr>
                                <td className={styles.labelCell}>
                                  {t('member.form.projectCode')}
                                  <span className={styles.requiredMark}>*</span>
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

                      <div className={styles.subSectionTitle}>
                        {t('member.form.companyAddress')}
                      </div>
                      <div className={styles.tableContainer}>
                        <table className={styles.detailTable}>
                          <FormColumns />
                          <tbody>
                            <CascadedAddressRows
                              form={form}
                              prefix="corpAddr"
                              disabled={isLockedReadOnly}
                            />
                          </tbody>
                        </table>
                      </div>
                      <AttachmentBlock
                        files={corpFiles}
                        disabled={isLockedReadOnly}
                        uploading={isUploading}
                        onUpload={(f) => validateAndUpload(f, 'corp', true)}
                        onRemove={(idx) => handleRemoveFile('corp', idx)}
                        onOpen={handleOpenAttachment}
                      />
                    </div>

                    <div className={styles.section}>
                      <div className={styles.sectionHeader}>
                        <span className={styles.sectionBadge}>5</span>
                        <span className={styles.sectionTitle}>
                          {t('member.form.legalRepInformation')}
                        </span>
                      </div>
                      <div className={styles.tableContainer}>
                        <table className={styles.detailTable}>
                          <FormColumns />
                          <tbody>
                            <tr>
                              <td className={styles.labelCell}>
                                {t('member.form.fullName')}
                                <span className={styles.requiredMark}>*</span>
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
                                {t('member.form.position')}
                                <span className={styles.requiredMark}>*</span>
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
                              <td className={styles.blankCell} colSpan={2} />
                            </tr>
                            <tr>
                              <td className={styles.labelCell}>
                                {t('member.form.idCardType')}
                                <span className={styles.requiredMark}>*</span>
                              </td>
                              <td className={styles.valueCell}>
                                <Form.Item name="legalRepIdType" className={styles.formItemCompact}>
                                  <AppRadio.Group
                                    options={[
                                      { label: 'CCCD', value: 'CCCD' },
                                      { label: 'CMND', value: 'CMND' },
                                      { label: t('member.form.passport'), value: 'PSPT' },
                                    ]}
                                  />
                                </Form.Item>
                              </td>
                              <td className={styles.labelCell}>
                                {t('member.form.idCardNumber')}
                                <span className={styles.requiredMark}>*</span>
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
                                {t('member.form.issuingAuthority')}
                                <span className={styles.requiredMark}>*</span>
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
                                {t('member.form.issueDate')}
                                <span className={styles.requiredMark}>*</span>
                              </td>
                              <td
                                className={styles.valueCell}
                                colSpan={legalRepIdType === 'CMND' ? 5 : 1}
                              >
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
                                    format="DD-MM-YYYY"
                                    placeholder="DD-MM-YYYY"
                                    className="w-full"
                                  />
                                </Form.Item>
                              </td>
                              {legalRepIdType !== 'CMND' && (
                                <>
                                  <td className={styles.labelCell}>
                                    {t('member.form.expiryDate')}
                                    <span className={styles.requiredMark}>*</span>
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
                                        format="DD-MM-YYYY"
                                        placeholder="DD-MM-YYYY"
                                        className="w-full"
                                      />
                                    </Form.Item>
                                  </td>
                                  <td className={styles.blankCell} colSpan={2} />
                                </>
                              )}
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      <div className={styles.subSectionTitle}>
                        {t('member.form.legalRepAddress')}
                      </div>
                      <div className={styles.tableContainer}>
                        <table className={styles.detailTable}>
                          <FormColumns />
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

                    <div className={styles.section}>
                      <div className={styles.sectionHeader}>
                        <span className={styles.sectionBadge}>6</span>
                        <span className={styles.sectionTitle}>
                          {t('member.form.contactPersonInformation')}
                        </span>
                      </div>
                      <div className={styles.tableContainer}>
                        <table className={styles.detailTable}>
                          <FormColumns />
                          <tbody>
                            <tr>
                              <td className={styles.labelCell}>
                                {t('member.form.appliedByLegalRep')}
                              </td>
                              <td className={styles.valueCell}>
                                <Form.Item name="selfApplyYn" className={styles.formItemCompact}>
                                  <AppRadio.Group
                                    onChange={(e) => handleSelfApplyChange(e.target.value)}
                                    options={[
                                      { label: t('member.form.appliedValues.Y'), value: 'Y' },
                                      { label: t('member.form.appliedValues.N'), value: 'N' },
                                    ]}
                                  />
                                </Form.Item>
                              </td>
                              <td className={styles.labelCell}>
                                {t('member.form.fullName')}
                                <span className={styles.requiredMark}>*</span>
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
                              <td className={styles.blankCell} colSpan={2} />
                            </tr>
                            <tr>
                              <td className={styles.labelCell}>
                                {t('member.form.idCardType')}
                                <span className={styles.requiredMark}>*</span>
                              </td>
                              <td className={styles.valueCell}>
                                <Form.Item name="agentIdType" className={styles.formItemCompact}>
                                  <AppRadio.Group
                                    disabled={selfApplyYn === 'Y'}
                                    options={[
                                      { label: 'CCCD', value: 'CCCD' },
                                      { label: 'CMND', value: 'CMND' },
                                      { label: t('member.form.passport'), value: 'PSPT' },
                                    ]}
                                  />
                                </Form.Item>
                              </td>
                              <td className={styles.labelCell}>
                                {t('member.form.idCardNumber')}
                                <span className={styles.requiredMark}>*</span>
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
                                {t('member.form.issuingAuthority')}
                                <span className={styles.requiredMark}>*</span>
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
                                {t('member.form.issueDate')}
                                <span className={styles.requiredMark}>*</span>
                              </td>
                              <td
                                className={styles.valueCell}
                                colSpan={agentIdType === 'CMND' ? 5 : 1}
                              >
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
                                    format="DD-MM-YYYY"
                                    placeholder="DD-MM-YYYY"
                                    className="w-full"
                                  />
                                </Form.Item>
                              </td>
                              {agentIdType !== 'CMND' && (
                                <>
                                  <td className={styles.labelCell}>
                                    {t('member.form.expiryDate')}
                                    <span className={styles.requiredMark}>*</span>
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
                                        format="DD-MM-YYYY"
                                        placeholder="DD-MM-YYYY"
                                        className="w-full"
                                      />
                                    </Form.Item>
                                  </td>
                                  <td className={styles.blankCell} colSpan={2} />
                                </>
                              )}
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      <div className={styles.subSectionTitle}>
                        {t('member.form.contactPersonAddress')}
                      </div>
                      <div className={styles.tableContainer}>
                        <table className={styles.detailTable}>
                          <FormColumns />
                          <tbody>
                            <CascadedAddressRows
                              form={form}
                              prefix="agentAddr"
                              disabled={isLockedReadOnly || selfApplyYn === 'Y'}
                            />
                          </tbody>
                        </table>
                      </div>
                      <AttachmentBlock
                        files={agentFiles}
                        disabled={isLockedReadOnly}
                        uploading={isUploading}
                        onUpload={(f) => validateAndUpload(f, 'agent')}
                        onRemove={(idx) => handleRemoveFile('agent', idx)}
                        onOpen={handleOpenAttachment}
                      />
                    </div>

                    <div className={styles.section}>
                      <div className={styles.sectionHeader}>
                        <span className={styles.sectionBadge}>7</span>
                        <span className={styles.sectionTitle}>
                          {t('member.form.powerOfAttorney')}
                        </span>
                      </div>
                      <AttachmentBlock
                        files={poaFiles}
                        required={isPoaRequired}
                        disabled={isLockedReadOnly}
                        uploading={isUploading}
                        onUpload={(f) => validateAndUpload(f, 'poa')}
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
                {t('common.cancel')}
              </ActionButton>
              {!isLockedReadOnly && (
                <ActionButton
                  intent="primary"
                  appearance="filled"
                  disabled={
                    isCreating ||
                    isUpdating ||
                    rejectApplication.isPending ||
                    assignOfficer.isPending
                  }
                  onClick={handleSubmit}
                >
                  {isEdit ? t('common.save') : t('common.register')}
                </ActionButton>
              )}
            </div>
          </div>
        </div>
      </Popup>
      {staffSearchOpen && (
        <EmployeeSearchPopup
          // With the member's session the server lists the roles snapshotted for it, the same it checks on save
          source={{
            type: 'candidates',
            atrzProcCd: MEMBER_JOIN_PROCESS,
            stpNo: MEMBER_JOIN_OFFICER_STEP,
            atrzHstryId: apiDetail?.basic?.atrzHstryId,
          }}
          onSelect={handleStaffSelect}
          onClose={() => setStaffSearchOpen(false)}
        />
      )}
    </>
  );
}
