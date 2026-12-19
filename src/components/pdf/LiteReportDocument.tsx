import { Document, Page, View, Text, Image, StyleSheet } from "@react-pdf/renderer";
import { getCardById } from "@/lib/cardData";
import { CARD_SYMBOL_MEANING } from "@/lib/cardSymbols";
import { COUNSELOR_INFO, DISCLAIMER, LITE_NEXT_STEP } from "@/lib/brand";
import { personalYearPeriod } from "@/lib/prompt";
import { withBasePath } from "@/lib/basePath";
import { LITE_COVER_NOTE, LITE_THANKS, ROLE_PERSONALITY, ROLE_SOUL } from "@/lib/liteReport";
import type { AllCardsResult } from "@/lib/numerology";
import type { IntakeInput, LiteReport } from "@/lib/types";
import {
  RippleOrnament,
  ensureFontsRegistered,
  ROSE,
  ROSE_DARK,
  SAND_BG,
  SAND_LINE,
  INK,
  INK_DEEP,
} from "./ReportDocument";

/**
 * 라이트 리포트(후기 보너스) PDF — 8쪽.
 * 1 표지 / 2 한눈에 보는 나의 이야기 / 3 두 가지 카드 / 4 기질과 행동 패턴 / 5 올해의 카드 /
 * 6~7 기질과 올해의 카드가 만날 때(네 영역) / 8 실천 가이드.
 * 모바일에서 읽을 수 있도록 본문은 15.5pt, 보조 글은 13pt 이상을 지킨다(일반 문서 본문 10~11pt보다 크다).
 * 각 필드의 최대 글자 수(LITE_LIMITS)로 채워도 8쪽을 넘지 않도록 맞췄다(전수 렌더링으로 확인).
 * 카드 번호·이름·이미지·키워드·그림 설명·상징 해설·기간·역할 설명은 모두 프로그램이 넣는다.
 */

const PINK_BG = "#F7ECEA";
/** 보조 글자색: 기존 INK_SOFT(#7A6A5F)보다 진하게 해서 아이보리 배경 위 명도 대비를 높였다 */
const SOFT = "#5C4E45";
const BODY = 15.5;
const SMALL = 13;

const s = StyleSheet.create({
  page: {
    backgroundColor: SAND_BG,
    fontFamily: "NotoSerifKR",
    color: INK,
    paddingTop: 34,
    paddingHorizontal: 42,
    paddingBottom: 54,
    fontSize: BODY,
    lineHeight: 1.7,
  },
  head: { fontSize: 11.5, letterSpacing: 2, color: ROSE, marginBottom: 5 },
  h1: { fontSize: 22, fontWeight: "bold", color: INK_DEEP, lineHeight: 1.35 },
  sub: { fontSize: SMALL, color: SOFT, marginTop: 4, lineHeight: 1.55 },
  rule: { borderBottomWidth: 1, borderBottomColor: SAND_LINE, marginTop: 10, marginBottom: 14 },
  label: { fontSize: 14.5, fontWeight: "bold", color: ROSE_DARK, marginTop: 10, marginBottom: 2 },
  body: { fontSize: BODY, color: INK, lineHeight: 1.65 },
  /** 정보량이 적은 쪽(6·7쪽)은 글자와 행간을 키워 여백을 줄이고 읽기 쉽게 한다 */
  bodyLg: { fontSize: 17, color: INK, lineHeight: 1.85 },
  bodyXl: { fontSize: 17.5, color: INK, lineHeight: 1.9 },
  labelLg: { fontSize: 15.5, fontWeight: "bold", color: ROSE_DARK, marginTop: 16, marginBottom: 4 },
  highlight: {
    backgroundColor: PINK_BG,
    borderLeftWidth: 3,
    borderLeftColor: ROSE,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 4,
  },
  highlightText: { fontSize: 17.5, fontWeight: "bold", color: INK_DEEP, lineHeight: 1.55 },
  box: { borderWidth: 1, borderColor: SAND_LINE, backgroundColor: "#FFFFFF", paddingVertical: 10, paddingHorizontal: 12 },
  boxLabel: { fontSize: 12.5, fontWeight: "bold", color: ROSE_DARK, marginBottom: 3 },
  small: { fontSize: SMALL, color: INK, lineHeight: 1.55 },
  smallSoft: { fontSize: SMALL, color: SOFT, lineHeight: 1.55 },
  smallRose: { fontSize: SMALL, color: ROSE_DARK, lineHeight: 1.55 },
  summaryBox: {
    borderWidth: 1,
    borderColor: SAND_LINE,
    backgroundColor: "#FFFFFF",
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  summaryTag: { fontSize: 13, fontWeight: "bold", color: ROSE_DARK, marginBottom: 5 },
  summaryText: { fontSize: 17.5, color: INK_DEEP, lineHeight: 1.65 },
  cardImg: { width: "100%", aspectRatio: 0.62, borderRadius: 4 },
  cardName: { fontSize: 14.5, fontWeight: "bold", color: INK_DEEP, textAlign: "center", marginTop: 5 },
  roleLabel: { fontSize: 13, color: ROSE_DARK, textAlign: "center", marginBottom: 4, letterSpacing: 1 },
  kwRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  kwWords: { fontSize: 15, fontWeight: "bold", color: INK_DEEP, marginBottom: 3 },
  action: { flexDirection: "row", marginBottom: 9 },
  checkBox: { width: 14, height: 14, borderWidth: 1.2, borderColor: ROSE, marginTop: 6, marginRight: 10 },
  actionText: { flex: 1, fontSize: BODY, lineHeight: 1.65 },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 42,
    width: 510, height: 21, lineHeight: 1.2,
    fontSize: 11,
    color: SOFT,
    textAlign: "center",
  },
  // 표지
  cover: { backgroundColor: SAND_BG, fontFamily: "NanumGothic", padding: 56, flexDirection: "column" },
  coverHead: { fontSize: 13, letterSpacing: 3, color: ROSE_DARK, textAlign: "center" },
  coverTitle: { fontFamily: "NanumMyeongjo", fontWeight: "bold", color: INK_DEEP, textAlign: "center", marginTop: 14 },
  coverSubtitle: { fontFamily: "NanumMyeongjo", fontSize: 18, color: ROSE_DARK, textAlign: "center", marginTop: 12 },
  coverInfo: { fontSize: 14, color: SOFT, textAlign: "center", marginTop: 4, letterSpacing: 0.5 },
  coverNote: { fontSize: 12, color: SOFT, textAlign: "center", lineHeight: 1.6 },
});

type Props = { input: IntakeInput; cards: AllCardsResult; lite: LiteReport };

function PageHead({ title, sub }: { title: string; sub?: string }) {
  return (
    <View>
      <Text style={s.head}>윤슬의 기질 연구소</Text>
      <Text style={s.h1}>{title}</Text>
      {sub ? <Text style={s.sub}>{sub}</Text> : null}
      <View style={s.rule} />
    </View>
  );
}

function Part({ label, text, size = "md" }: { label: string; text: string; size?: "md" | "lg" | "xl" }) {
  return (
    <View wrap={false}>
      <Text style={size === "md" ? s.label : s.labelLg}>{label}</Text>
      <Text style={size === "md" ? s.body : size === "lg" ? s.bodyLg : s.bodyXl}>{text}</Text>
    </View>
  );
}

function Highlight({ text }: { text: string }) {
  return (
    <View style={s.highlight} wrap={false}>
      <Text style={s.highlightText}>{text}</Text>
    </View>
  );
}

function CardImage({ id }: { id: number }) {
  // eslint-disable-next-line jsx-a11y/alt-text -- @react-pdf/renderer Image, not an HTML img
  return <Image src={withBasePath(getCardById(id).image)} style={s.cardImg} />;
}

/** 카드 그림 설명(강의자료 기반 imagery) + 상징 해설(cardSymbols) */
function SymbolText({ id }: { id: number }) {
  const c = getCardById(id);
  return (
    <View>
      <Text style={s.small}>{c.imagery}</Text>
      <Text style={[s.smallRose, { marginTop: 3 }]}>{CARD_SYMBOL_MEANING[id]}</Text>
    </View>
  );
}

const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return y && m && d ? `${y}.${m}.${d}` : iso;
};

export default function LiteReportDocument({ input, cards, lite }: Props) {
  ensureFontsRegistered();
  const name = input.name?.trim() || "내담자";
  const nameLabel = `${name}님`;
  const P = getCardById(cards.personality);
  const S = getCardById(cards.soul);
  const Y = getCardById(cards.thisYear);
  const same = cards.personality === cards.soul;
  const period = personalYearPeriod(cards.anchorYear, input.birth.month, input.birth.day);
  const birth = `${input.birth.year}.${input.birth.month}.${input.birth.day}`;
  const titleSize = name.length <= 4 ? 34 : name.length <= 7 ? 29 : 24;
  const counselorNote = input.consult?.counselorNote?.trim();

  return (
    <Document title={`${nameLabel} · 윤슬의 기질 연구소 수비학 타로 리포트`}>
      {/* 1쪽: 표지 */}
      <Page size="A4" style={s.cover}>
        <Text style={s.coverHead}>윤 슬 의 기 질 연 구 소</Text>
        <View style={{ flex: 1.2 }} />
        <View style={{ alignItems: "center" }}>
          <RippleOrnament />
          <Text style={[s.coverTitle, { fontSize: titleSize }]}>{nameLabel}의{"\n"}수비학 타로 리포트</Text>
          <Text style={s.coverSubtitle}>나의 타고난 기질과 올해의 방향</Text>
        </View>
        <View style={{ flex: 0.8 }} />
        <View style={{ alignItems: "center" }}>
          <Text style={s.coverInfo}>생년월일 {birth}</Text>
          <Text style={s.coverInfo}>리포트 작성일 {fmtDate(input.consultDate)}</Text>
        </View>
        <View style={{ flex: 0.7 }} />
        <View style={{ alignItems: "center", paddingHorizontal: 20 }}>
          <Text style={s.coverNote}>{LITE_COVER_NOTE}</Text>
          <Text style={[s.coverNote, { marginTop: 10, color: ROSE_DARK }]}>윤슬의 기질 연구소</Text>
        </View>
      </Page>

      {/* 2쪽: 한눈에 보는 나의 이야기 */}
      <Page size="A4" style={s.page}>
        <PageHead title="한눈에 보는 나의 이야기" />
        {(["나의 타고난 힘", "나도 모르게 반복하기 쉬운 행동 패턴", "올해의 핵심 메시지"] as const).map((tag, i) => (
          <View key={tag} style={s.summaryBox} wrap={false}>
            <Text style={s.summaryTag}>
              {i + 1}. {tag}
            </Text>
            <Text style={s.summaryText}>{lite.summary[i]}</Text>
          </View>
        ))}
        <Text style={[s.smallSoft, { marginTop: 4 }]}>
          내 경험과 닮은 점도, 다른 점도 있을 거예요. 다음 쪽부터 카드와 함께 하나씩 풀어 드릴게요.
        </Text>
        <Text style={s.footer} fixed>윤슬의 기질 연구소  ·  2 / 8</Text>
      </Page>

      {/* 3쪽: 나를 구성하는 두 가지 카드 */}
      <Page size="A4" style={s.page}>
        <PageHead title="나를 구성하는 두 가지 카드" sub={`생년월일 ${birth}의 숫자로 계산한 카드예요.`} />
        {same ? (
          <View>
            <View style={{ flexDirection: "row", justifyContent: "center", gap: 18 }}>
              {(["성격카드", "영혼카드"] as const).map((role) => (
                <View key={role} style={{ width: "22%" }}>
                  <Text style={s.roleLabel}>{role}</Text>
                  <CardImage id={P.id} />
                </View>
              ))}
            </View>
            <Text style={s.cardName}>
              {P.id}. {P.nameKo}
            </Text>
            <View style={[s.box, { marginTop: 10 }]} wrap={false}>
              <Text style={s.smallSoft}>성격카드 · {ROLE_PERSONALITY}</Text>
              <Text style={s.smallSoft}>영혼카드 · {ROLE_SOUL}</Text>
              <Text style={[s.boxLabel, { marginTop: 7 }]}>
                {P.nameKo} · {P.keywords.join(" · ")}
              </Text>
              <SymbolText id={P.id} />
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: "row", gap: 14 }}>
            {(
              [
                ["성격카드", P, ROLE_PERSONALITY],
                ["영혼카드", S, ROLE_SOUL],
              ] as const
            ).map(([role, c, roleText]) => (
              <View key={role} style={{ flex: 1 }}>
                <Text style={s.roleLabel}>{role}</Text>
                <View style={{ alignItems: "center" }}>
                  <View style={{ width: "30%" }}>
                    <CardImage id={c.id} />
                  </View>
                </View>
                <Text style={s.cardName}>
                  {c.id}. {c.nameKo}
                </Text>
                <Text style={[s.smallSoft, { textAlign: "center", marginTop: 2 }]}>{roleText}</Text>
                <View style={[s.box, { marginTop: 8, paddingHorizontal: 10 }]}>
                  <Text style={s.boxLabel}>{c.keywords.join(" · ")}</Text>
                  <SymbolText id={c.id} />
                </View>
              </View>
            ))}
          </View>
        )}
        <View wrap={false}>
          <Text style={s.label}>{same ? "두 카드에 공통으로 나타나는 기질" : "두 카드의 관계"}</Text>
          <Text style={s.body}>{lite.relation}</Text>
        </View>
        <Text style={s.footer} fixed>윤슬의 기질 연구소  ·  3 / 8</Text>
      </Page>

      {/* 4쪽: 타고난 기질과 행동 패턴 */}
      <Page size="A4" style={s.page}>
        <PageHead title="타고난 기질과 행동 패턴" />
        <Highlight text={lite.core.highlight} />
        <Part label="생각하는 방식과 원동력" text={lite.core.mindset} />
        <Part label="강점이 지나칠 때" text={lite.core.strengthChain} />
        <Part label="관계와 갈등에서" text={lite.core.relationships} />
        <Part label="힘이 나는 환경" text={lite.core.environment} />
        <Text style={s.footer} fixed>윤슬의 기질 연구소  ·  4 / 8</Text>
      </Page>

      {/* 5쪽: 올해의 카드 */}
      <Page size="A4" style={s.page}>
        <PageHead
          title="올해의 카드"
          sub={`올해카드는 1월~12월이 아니라 생일(${input.birth.month}월 ${input.birth.day}일)을 기준으로 바뀌어요. 생일부터 다음 생일 전날까지가 한 해예요.`}
        />
        <View style={{ flexDirection: "row", gap: 16 }}>
          <View style={{ width: "26%" }}>
            <Text style={s.roleLabel}>올해카드</Text>
            <CardImage id={Y.id} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[s.h1, { fontSize: 20 }]}>
              {Y.id}. {Y.nameKo}
            </Text>
            <Text style={[s.smallRose, { marginTop: 2 }]}>적용 기간 {period}</Text>
            <Text style={[s.smallSoft, { marginTop: 1 }]}>{Y.yearCardTheme.title}</Text>
            <Text style={[s.smallSoft, { marginTop: 1 }]}>키워드 {Y.keywords.join(" · ")}</Text>
            <Text style={[s.label, { marginTop: 10 }]}>올해의 핵심 테마</Text>
            <Text style={[s.body, { fontSize: 14.5 }]}>{lite.year.theme}</Text>
          </View>
        </View>
        <View style={s.kwRow} wrap={false}>
          <View style={[s.box, { flex: 1 }]}>
            <Text style={s.boxLabel}>활용할 에너지</Text>
            <Text style={s.kwWords}>{lite.year.energyTraits.join(" · ")}</Text>
            <Text style={s.small}>{lite.year.energyNote}</Text>
          </View>
          <View style={[s.box, { flex: 1, backgroundColor: PINK_BG, borderColor: "#E6C9C4" }]}>
            <Text style={s.boxLabel}>지나칠 때 주의할 점</Text>
            <Text style={s.kwWords}>{lite.year.excessTraits.join(" · ")}</Text>
            <Text style={s.small}>{lite.year.excessNote}</Text>
          </View>
        </View>
        <View style={[s.box, { marginTop: 10 }]} wrap={false}>
          <Text style={s.boxLabel}>카드 그림과 상징</Text>
          <SymbolText id={Y.id} />
        </View>
        <Text style={s.footer} fixed>윤슬의 기질 연구소  ·  5 / 8</Text>
      </Page>

      {/* 6쪽: 기질과 올해의 카드가 만날 때 (1) */}
      <Page size="A4" style={s.page}>
        <PageHead
          title="타고난 기질과 올해의 카드가 만날 때"
          sub={`성격 ${P.nameKo} · 영혼 ${S.nameKo} · 올해 ${Y.nameKo}, 세 장을 함께 읽었어요.`}
        />
        <Highlight text={lite.combo.highlight} />
        <Part label="일과 성장" text={lite.combo.work} size="lg" />
        <Part label="금전과 선택" text={lite.combo.money} size="lg" />
        <Text style={s.footer} fixed>윤슬의 기질 연구소  ·  6 / 8</Text>
      </Page>

      {/* 7쪽: 기질과 올해의 카드가 만날 때 (2) */}
      <Page size="A4" style={s.page}>
        <PageHead title="타고난 기질과 올해의 카드가 만날 때" sub="관계, 그리고 나 자신" />
        <Part label="인간관계와 연애" text={lite.combo.relationships} size={lite.combo.consultNote ? "md" : "xl"} />
        <Part label="나 자신과 내면의 변화" text={lite.combo.inner} size={lite.combo.consultNote ? "md" : "xl"} />
        {lite.combo.consultNote ? (
          <View style={[s.box, { marginTop: 16 }]} wrap={false}>
            <Text style={s.boxLabel}>오늘의 고민과 연결해 보면</Text>
            <Text style={[s.body, { fontSize: 15.5 }]}>{lite.combo.consultNote}</Text>
          </View>
        ) : null}
        <Text style={s.footer} fixed>윤슬의 기질 연구소  ·  7 / 8</Text>
      </Page>

      {/* 8쪽: 나를 위한 실천 가이드 */}
      <Page size="A4" style={s.page}>
        <PageHead title="나를 위한 실천 가이드" />
        {lite.actions.map((a, i) => (
          <View key={i} style={s.action} wrap={false}>
            <View style={s.checkBox} />
            <Text style={s.actionText}>{a}</Text>
          </View>
        ))}
        <Text style={[s.body, { marginTop: 8 }]}>{lite.closing}</Text>
        {counselorNote ? (
          <View style={[s.highlight, { marginTop: 12 }]} wrap={false}>
            <Text style={[s.boxLabel, { marginBottom: 2 }]}>상담사의 한마디</Text>
            <Text style={[s.body, { fontSize: 15.5 }]}>{counselorNote}</Text>
          </View>
        ) : null}
        {counselorNote ? null : (
          <View style={{ alignItems: "center", marginTop: 10 }}>
            <RippleOrnament />
          </View>
        )}
        <View style={[s.box, { marginTop: 10 }]} wrap={false}>
          <Text style={s.small}>{LITE_THANKS}</Text>
          <Text style={[s.boxLabel, { marginTop: 8 }]}>
            {COUNSELOR_INFO.name}
            {COUNSELOR_INFO.contact ? `  ·  ${COUNSELOR_INFO.contact}` : ""}
          </Text>
          <Text style={s.smallSoft}>
            {COUNSELOR_INFO.intro}
            {LITE_NEXT_STEP ? ` ${LITE_NEXT_STEP}` : ""}
          </Text>
        </View>
        <Text style={[s.smallSoft, { marginTop: 10, fontSize: 12 }]}>{DISCLAIMER}</Text>
        <Text style={s.footer} fixed>윤슬의 기질 연구소  ·  8 / 8</Text>
      </Page>
    </Document>
  );
}
