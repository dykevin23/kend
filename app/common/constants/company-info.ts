/**
 * 사업자정보 (footer, 서비스 소개 페이지 등 공통 노출용)
 * 사업자등록증·통신판매업신고증 기재 내용과 완전히 일치해야 함.
 * 전자상거래법상 사이버몰 표시 항목: 상호·대표자·주소·전화·전자우편·사업자등록번호·
 * 통신판매업 신고번호·호스팅서비스 제공자
 */
export const COMPANY_INFO = {
  name: "주식회사 에이드노션 (Aidenotion Inc.)",
  ceo: "이경근",
  businessRegistrationNumber: "624-87-03600",
  address: "서울특별시 서초구 명달로 122-12, B동 5층 502호(서초동, 코지밸리 비)",
  phone: "010-9968-3613",
  email: "aidenotionsupport@gmail.com",
  // 통신판매업신고증 (2026-11-17, 서울특별시 서초구청)
  mailOrderSalesRegistrationNumber: "제2026-서울서초-3908호" as string | null,
  // 공정거래위원회 사업자정보 공개 페이지
  businessInfoUrl: "https://www.ftc.go.kr/bizCommPop.do?wrkr_no=6248703600",
  // 실제 서비스를 올려 둔 곳 (웹: Vercel, DB·저장소: Supabase)
  hostingProvider: "Vercel Inc., Supabase Inc.",
} as const;

/**
 * 통신판매중개자 고지 (전자상거래법 제20조) — 입점 판매자의 상품을 중개하므로,
 * 회사가 거래 당사자가 아니라는 사실을 하단·상품 상세·결제 화면에서 미리 알린다.
 * 회사가 직접 판매하는 상품이 생기면 그 상품은 회사가 판매자임을 따로 표시해야 한다.
 */
export const MARKETPLACE_NOTICE =
  "주식회사 에이드노션은 통신판매중개자로서 통신판매의 당사자가 아닙니다. 입점 판매자가 판매하는 상품의 정보와 거래에 대한 책임은 각 판매자에게 있습니다.";
