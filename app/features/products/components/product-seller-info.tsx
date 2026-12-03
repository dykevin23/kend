import { MARKETPLACE_NOTICE } from "~/common/constants/company-info";

interface Props {
  seller: {
    name: string;
    businessNumber: string;
    representativeName: string;
    address: string;
    csPhone: string | null;
    csEmail: string | null;
    mailOrderSalesNumber: string | null;
    mailOrderSalesExempt: boolean;
  };
}

// 숫자 10자리 사업자번호 → 000-00-00000
const formatBizNo = (value: string) => {
  const digits = value.replace(/\D/g, "");
  return digits.length === 10
    ? `${digits.slice(0, 3)}-${digits.slice(3, 5)}-${digits.slice(5)}`
    : value;
};

// 전화번호: 숫자만 입력된 경우에만 하이픈을 넣는다 (이미 하이픈이 있으면 입력 그대로)
const formatPhone = (value: string | null) => {
  if (!value) return value;
  const v = value.trim();
  if (!/^\d+$/.test(v)) return v;
  if (/^02\d{7,8}$/.test(v)) return v.replace(/^(02)(\d{3,4})(\d{4})$/, "$1-$2-$3"); // 서울
  if (/^1[5-9]\d{6}$/.test(v)) return v.replace(/^(\d{4})(\d{4})$/, "$1-$2"); // 대표번호 1588 등
  if (/^0\d{9,10}$/.test(v)) return v.replace(/^(0\d{2})(\d{3,4})(\d{4})$/, "$1-$2-$3"); // 휴대폰·지역번호
  return v;
};

// 통신판매업 신고번호: 앞의 "제"·뒤의 "호"가 빠졌으면 붙인다 (예: 2026-서울서초-0000 → 제2026-서울서초-0000호)
const formatMailOrderNo = (value: string | null) => {
  if (!value) return value;
  let v = value.trim();
  if (!v.startsWith("제")) v = `제${v}`;
  if (!v.endsWith("호")) v = `${v}호`;
  return v;
};

/**
 * 판매자 정보 + 통신판매중개자 고지 (전자상거래법 제20조)
 * 통신판매중개자는 구매 전에 판매자 정보를 제공해야 한다.
 * 값은 seller 판매자 등록 정보에서 입력 — 기존 판매자는 비어 있을 수 있어 빈 항목은 숨긴다.
 */
export default function ProductSellerInfo({ seller }: Props) {
  const rows = [
    { label: "상호", value: seller.name },
    { label: "대표자", value: seller.representativeName },
    { label: "사업자등록번호", value: formatBizNo(seller.businessNumber) },
    { label: "사업장 소재지", value: seller.address },
    { label: "고객센터", value: formatPhone(seller.csPhone) },
    { label: "이메일", value: seller.csEmail },
    {
      label: "통신판매업 신고",
      value: seller.mailOrderSalesExempt ? "신고 면제" : formatMailOrderNo(seller.mailOrderSalesNumber),
    },
  ].filter((row) => row.value);

  return (
    <section className="flex flex-col gap-3 px-5 py-6 bg-white">
      <h3 className="text-[15px] font-bold text-gray-900">판매자 정보</h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[12.5px] leading-5">
        {rows.map((row) => (
          <div key={row.label} className="contents">
            <dt className="text-gray-500">{row.label}</dt>
            <dd className="text-gray-800 break-keep">{row.value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-[11.5px] leading-[1.5] text-gray-500">{MARKETPLACE_NOTICE}</p>
    </section>
  );
}
