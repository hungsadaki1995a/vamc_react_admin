import dayjs from 'dayjs';
import { CORPORATE, INDIVIDUAL, REAL_ESTATE, VEHICLES } from './cic-fields';
import type { CicRecord } from './cic-fields';

// Sample data for the layout only: CIC Data Management has no backend API yet.
// Replace with the API hooks once the batch and the CIC endpoints exist.

export type BatchResult = 'NOT_RUN' | 'SUCCESS' | 'PARTIAL_FAILURE' | 'FAILURE';

export interface BulkUpload {
  id: string;
  /** ISO date-time. */
  uploadedAt: string;
  fileName: string;
  result: BatchResult;
  /** Debt rows + collateral asset rows after conversion; undefined when the file could not be read. */
  totalCount?: number;
  successCount?: number;
  failureCount?: number;
  appliedAt?: string;
  uploadedBy: string;
}

export interface UploadFailure {
  /** "Debt 12", "Collateral Asset 9". */
  sheetRow: string;
  itemName: string;
  inputValue?: string;
  errorDetails: string;
}

/** Uploads relative to today, so the default "last 30 days" search always shows them. */
function at(daysAgo: number, time: string): string {
  const [hour, minute] = time.split(':').map(Number);
  return dayjs().startOf('day').subtract(daysAgo, 'day').hour(hour).minute(minute).toISOString();
}

/** The batch applies a file at 03:00 the day after the upload. */
const appliedAfter = (daysAgo: number) => at(daysAgo - 1, '03:00');

export const MOCK_UPLOADS: BulkUpload[] = [
  {
    id: 'u7',
    uploadedAt: at(0, '09:12'),
    fileName: 'CIC_20261111.xlsx',
    result: 'NOT_RUN',
    totalCount: 1250,
    uploadedBy: 'admin01',
  },
  {
    id: 'u6',
    uploadedAt: at(1, '09:05'),
    fileName: 'CIC_20261110.xlsx',
    result: 'SUCCESS',
    totalCount: 1232,
    successCount: 1232,
    failureCount: 0,
    appliedAt: appliedAfter(1),
    uploadedBy: 'admin01',
  },
  {
    id: 'u5',
    uploadedAt: at(2, '09:20'),
    fileName: 'CIC_20261109.xlsx',
    result: 'PARTIAL_FAILURE',
    totalCount: 1231,
    successCount: 1227,
    failureCount: 4,
    appliedAt: appliedAfter(2),
    uploadedBy: 'admin02',
  },
  {
    id: 'u4',
    uploadedAt: at(3, '17:41'),
    fileName: 'CIC_20261108_edited.xlsx',
    result: 'FAILURE',
    totalCount: 1231,
    successCount: 0,
    failureCount: 1231,
    uploadedBy: 'admin01',
  },
  {
    id: 'u3',
    uploadedAt: at(6, '09:02'),
    fileName: 'CIC_20261105.xlsx',
    result: 'FAILURE',
    uploadedBy: 'admin02',
  },
  {
    id: 'u2',
    uploadedAt: at(7, '09:10'),
    fileName: 'CIC_20261104.xlsx',
    result: 'SUCCESS',
    totalCount: 1223,
    successCount: 1223,
    failureCount: 0,
    appliedAt: appliedAfter(7),
    uploadedBy: 'admin01',
  },
  {
    id: 'u1',
    uploadedAt: at(8, '09:08'),
    fileName: 'CIC_20261103.xlsx',
    result: 'PARTIAL_FAILURE',
    totalCount: 1224,
    successCount: 1222,
    failureCount: 2,
    appliedAt: appliedAfter(8),
    uploadedBy: 'admin01',
  },
];

const SAMPLE_FAILURES: UploadFailure[] = [
  { sheetRow: 'Debt 12', itemName: 'Loan Contract No.', errorDetails: 'Required field.' },
  {
    sheetRow: 'Debt 47',
    itemName: 'Loan Disbursement Date',
    inputValue: '2026-13-05',
    errorDetails: 'Invalid date format.',
  },
  {
    sheetRow: 'Collateral Asset 9',
    itemName: 'Collateral Type Code',
    inputValue: '999',
    errorDetails: 'This value cannot be selected.',
  },
  {
    sheetRow: 'Debt 88',
    itemName: 'Interest Rate',
    inputValue: 'abc',
    errorDetails: 'Only numbers can be entered.',
  },
];

/** Sheet order of the Integrated Form file. */
const SHEET_ORDER = ['Debt', 'Collateral Asset'];

/** Failure Details rows of an upload, sorted by sheet and row (the design's 4 samples repeated up to the count). */
export function mockFailures(upload: BulkUpload): UploadFailure[] {
  const count = upload.failureCount ?? 0;
  const rows = Array.from({ length: count }, (_, index) => {
    const sample = SAMPLE_FAILURES[index % SAMPLE_FAILURES.length];
    if (index < SAMPLE_FAILURES.length) return sample;
    const [sheet] = sample.sheetRow.split(/ (?=\d+$)/);
    return { ...sample, sheetRow: `${sheet} ${100 + index}` };
  });
  const order = (row: UploadFailure) => {
    const match = /^(.*) (\d+)$/.exec(row.sheetRow);
    return { sheet: match?.[1] ?? row.sheetRow, row: Number(match?.[2] ?? 0) };
  };
  return rows.sort((a, b) => {
    const x = order(a);
    const y = order(b);
    return x.sheet === y.sheet
      ? x.row - y.row
      : SHEET_ORDER.indexOf(x.sheet) - SHEET_ORDER.indexOf(y.sheet);
  });
}

// ── Debt / collateral asset rows ─────────────────────────────────────────────

const ISSUER = 'Ministry of Public Security';

const CUSTOMERS: Record<string, string>[] = [
  {
    cicCd: 'CIC001200',
    custNo: 'KH005300',
    custNm: 'Nguyễn Văn An',
    custTp: INDIVIDUAL,
    citizenId: '079012341230',
    idIssueDt: '12-05-2021',
    idIssuer: ISSUER,
    phone: '0901234670',
    district: 'Ba Đình',
    addr: 'Số 12, Ngõ 34',
    ward: 'Phường Vĩnh Phúc',
  },
  {
    cicCd: 'CIC001202',
    custNo: 'KH005302',
    custNm: 'Lê Minh Cường',
    custTp: INDIVIDUAL,
    citizenId: '079012341232',
    idIssueDt: '03-08-2020',
    idIssuer: ISSUER,
    phone: '0907654670',
    district: 'Đống Đa',
    addr: 'Số 45, Ngõ 12',
    ward: 'Phường Láng Hạ',
  },
  {
    cicCd: 'CIC001204',
    custNo: 'KH005304',
    custNm: 'Công ty Mẫu E',
    custTp: CORPORATE,
    taxCd: '0101234589',
    estbDt: '15-06-2010',
    empCnt: '120',
    charterCap: '50.000',
    repNm: 'Trần Văn Bình',
    repCitizenId: '001085012345',
    repIssueDt: '20-04-2021',
    repIssuer: ISSUER,
    entTp: 'Joint Stock Company',
    phone: '0243456670',
    district: 'Cầu Giấy',
    addr: 'Số 88, Ngõ 21',
    ward: 'Phường Dịch Vọng',
  },
];

const BRANCH = {
  branchCd: '01201002',
  branchNm: 'Ngân hàng Mẫu - CN Ba Đình',
  reportDt: '31-01-2026',
};

/** Customer columns of a row (address columns differ per sheet). */
function customerValues(customer: Record<string, string>): Record<string, string> {
  const { district: _district, addr: _addr, ward: _ward, ...rest } = customer;
  return rest;
}

const DEBT_AMOUNTS = [
  { outstanding: '13.760', overduePrin: '1.067', overdueInt: '520' },
  { outstanding: '7.868', overduePrin: '820', overdueInt: '310' },
  { outstanding: '12.830', overduePrin: '2.110', overdueInt: '905' },
];

export const MOCK_DEBTS: CicRecord[] = Array.from({ length: 7 }, (_, index) => {
  const customer = CUSTOMERS[index % 3];
  const suffix = String(index * 2).padStart(2, '0');
  return {
    id: `debt-${index + 1}`,
    no: index + 1,
    values: {
      ...customerValues(customer),
      district: customer.district,
      province: 'Hanoi',
      addr: customer.addr,
      ciAction: 'Collateral Disposal in Progress',
      bizStatus: 'Operating',
      coopAttitude: 'Cooperative',
      ...BRANCH,
      loanCtrtNo: `8680030536${suffix}`,
      cltrStatus: '1',
      assumAgrNo: `8600030539${suffix}`,
      disbDt: '12-12-2017',
      assumEndDt: '12-02-2027',
      creditTermCd: '03',
      creditExtTp: 'Loan',
      lendingMethod: 'Per-loan Lending',
      currencyCd: 'VND',
      ...DEBT_AMOUNTS[index % 3],
      interestRate: '14',
      internalClass: 'Grade 5',
      cicClass: 'Grade 5',
      prinOverdueDt: '29-07-2024',
      intOverdueDt: '29-01-2024',
      reschedCnt: '0',
      reschedPrin: '0',
      reschedInt: '0',
      purposeSector: 'Real Estate Business',
      purposeField: 'Real estate investment/business',
      purposeDesc: 'Mua căn hộ chung cư',
    },
  };
});

const REAL_ESTATE_VALUES = {
  reTp: 'Residential Land',
  reUse: 'Residence',
  area: '153',
  lng: '105.8542',
  lat: '21.0285',
  cltrDesc: 'Quyền sử dụng đất ở tại Hà Nội',
};

const VEHICLE_VALUES = {
  vehTp: 'Car',
  vehDetailTp: 'Passenger car (7 seats)',
  vehUse: 'Business',
  vehBrand: 'Toyota',
  vehLoad: '7 seats',
  vehYear: '2021',
  vehPlace: 'Vietnam',
  cltrDesc: 'Xe ô tô con 7 chỗ',
};

const COLLATERAL_AMOUNTS = [
  { totalValue: '3.735', loanValue: '401' },
  { totalValue: '22.701', loanValue: '508' },
  { totalValue: '1.200', loanValue: '350' },
];

const COLLATERAL_CODES = [
  '4981236',
  '4303490',
  '4512007',
  '4981237',
  '4303491',
  '4512008',
  '4981238',
];

export const MOCK_COLLATERALS: CicRecord[] = Array.from({ length: 7 }, (_, index) => {
  const customer = CUSTOMERS[index % 3];
  const vehicle = index % 3 === 2;
  const amounts = COLLATERAL_AMOUNTS[index % 3];
  return {
    id: `collateral-${index + 1}`,
    no: index + 1,
    values: {
      ...customerValues(customer),
      custAddr: `Hà Nội, ${customer.district}`,
      ...BRANCH,
      cltrCd: COLLATERAL_CODES[index],
      cltrTp: vehicle ? VEHICLES : REAL_ESTATE,
      ...(vehicle
        ? VEHICLE_VALUES
        : { ...REAL_ESTATE_VALUES, imgPath: `/img/coll_${COLLATERAL_CODES[index]}.jpg` }),
      ...amounts,
      appraisedValue: amounts.totalValue,
      appraisalAgency: 'Công ty Thẩm định Mẫu',
      appraisalDt: '18-03-2024',
      ctrtNo: MOCK_DEBTS[index].values.loanCtrtNo,
      ownerNm: customer.custNm,
      locAddr: customer.addr,
      ward: customer.ward,
      locProvince: 'Hanoi',
      notarStatus: 'Notarized',
      securedReg: 'Registered',
      ownership: 'Owned by Borrower',
    },
  };
});
