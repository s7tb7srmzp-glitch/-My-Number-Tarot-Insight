import { Document, Page, View, Text, Image, StyleSheet } from "@react-pdf/renderer";
import { getCardById } from "@/lib/cardData";
import { COUNSELOR_INFO, DISCLAIMER, LITE_NEXT_STEP } from "@/lib/brand";
import { personalYearPeriod } from "@/lib/prompt";
import { withBasePath } from "@/lib/basePath";
import { CARD_SYMBOL_MEANING } from "@/lib/cardSymbols";
import { ROLE_PERSONALITY, ROLE_SOUL } from "@/lib/liteReport";
import type { AllCardsResult } from "@/lib/numerology";
import type { IntakeInput, LiteReport } from "@/lib/types";
import {
  CoverPage,
  RippleOrnament,
  ensureFontsRegistered,
  ROSE,
  ROSE_DARK,
  SAND_BG,
  SAND_LINE,
  INK,
  INK_SOFT,
  INK_DEEP,
} from "./ReportDocument";

const PINK_BG = "#F7ECEA";

const s = StyleSheet.create({
  page: {
    backgroundColor: SAND_BG,
    fontFamily: "NotoSerifKR",
    color: INK,
    paddingTop: 40,
    paddingHorizontal: 42,
    paddingBottom: 64,
    fontSize: 16,
    lineHeight: 1.7,
  },
  head: { fontSize: 12, letterSpacing: 2, color: ROSE, marginBottom: 6 },
  h1: { fontSize: 23, fontWeight: "bold", color: INK, marginBottom: 6, lineHeight: 1.35 },
  line: { borderBottomWidth: 1, borderBottomColor: SAND_LINE, marginTop: 8, marginBottom: 16 },
  sub: { fontSize: 13, color: INK_SOFT, marginBottom: 14, lineHeight: 1.6 },
  /** 소제목 */
  label: { fontSize: 14, fontWeight: "bold", color: ROSE_DARK, marginBottom: 4, marginTop: 14 },
  body: { fontSize: 17, color: INK, lineHeight: 1.8 },
  /** 페이지의 핵심 문장 */
  highlight: {
    backgroundColor: PINK_BG,
    borderLeftWidth: 3,
    borderLeftColor: ROSE,
    paddingVertical: 11,
    paddingHorizontal: 14,
    marginTop: 4,
    marginBottom: 6,
  },
  highlightText: { fontSize: 18, fontWeight: "bold", color: INK_DEEP, lineHeight: 1.6 },
  callout: {
    borderWidth: 1,
    borderColor: SAND_LINE,
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginTop: 12,
    backgroundColor: "#FFFFFF",
  },
  calloutLabel: { fontSize: 12, color: ROSE_DARK, marginBottom: 2 },
  summaryBox: {
    borderWidth: 1,
    borderColor: SAND_LINE,
    backgroundColor: "#FFFFFF",
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  summaryTag: { fontSize: 12.5, fontWeight: "bold", color: ROSE_DARK, marginBottom: 4 },
  summaryText: { fontSize: 17, color: INK_DEEP, lineHeight: 1.65 },
  cardRow: { flexDirection: "row", gap: 22, justifyContent: "center", marginTop: 6 },
  cardCol: { width: "20%", alignItems: "center" },
  cardRole: { fontSize: 13, color: ROSE_DARK, marginBottom: 4 },
  cardImg: { width: "100%", aspectRatio: 0.62, borderRadius: 4 },
  cardName: { fontSize: 14, marginTop: 5, textAlign: "center", fontWeight: "bold" },
  roleText: { fontSize: 12, color: INK_SOFT, lineHeight: 1.5, marginTop: 4, textAlign: "center" },
  imageryBox: {
    borderWidth: 1,
    borderColor: SAND_LINE,
    backgroundColor: "#FFFFFF",
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginTop: 14,
  },
  imageryText: { fontSize: 12.5, color: INK, lineHeight: 1.5 },
  kwRow: { flexDirection: "row", gap: 12, marginTop: 6 },
  kwBox: { flex: 1, borderWidth: 1, borderColor: SAND_LINE, backgroundColor: "#FFFFFF", padding: 11 },
  kwBoxCaution: { flex: 1, borderWidth: 1, borderColor: "#E6C9C4", backgroundColor: PINK_BG, padding: 11 },
  kwTitle: { fontSize: 12.5, fontWeight: "bold", color: ROSE_DARK, marginBottom: 3 },
  kwWords: { fontSize: 16, fontWeight: "bold", color: INK_DEEP, marginBottom: 3 },
  kwNote: { fontSize: 13.5, color: INK, lineHeight: 1.6 },
  periodLine: { fontSize: 13, color: INK_SOFT, textAlign: "center", marginTop: 6, marginBottom: 10, lineHeight: 1.5 },
  action: { flexDirection: "row", marginBottom: 10 },
  checkBox: {
    width: 15,
    height: 15,
    borderWidth: 1.2,
    borderColor: ROSE,
    marginTop: 5,
    marginRight: 10,
  },
  actionText: { flex: 1, fontSize: 16, lineHeight: 1.65 },
  counselor: {
    borderWidth: 1,
    borderColor: SAND_LINE,
    backgroundColor: "#FFFFFF",
    padding: 12,
    marginTop: 16,
  },
  small: { fontSize: 12, color: INK_SOFT, lineHeight: 1.6 },
  footer: {
    position: "absolute",
    bottom: 26,
    left: 42,
    right: 42,
    fontSize: 11,
    color: INK_SOFT,
    textAlign: "center",
  },
});

type Props = {
  input: IntakeInput;
  cards: AllCardsResult;
  lite: LiteReport;
};

function PageNo() {
  return (
    <Text
      style={s.footer}
      fixed
      render={({ pageNumber, totalPages }) => `윤슬의 수비학 타로 상담 리포트  ·  ${pageNumber} / ${totalPages}`}
    />
  );
}

function PageHead({ title, sub }: { title: string; sub?: string }) {
  return (
    <View>
      <Text style={s.head}>윤슬의 수비학 타로 상담 리포트</Text>
      <Text style={s.h1}>{title}</Text>
      {sub ? <Text style={s.sub}>{sub}</Text> : null}
      <View style={s.line} />
    </View>
  );
}

function Part({ label, text }: { label: string; text: string }) {
  return (
    <View>
      <Text style={s.label} minPresenceAhead={80}>
        {label}
      </Text>
      <Text style={s.body}>{text}</Text>
    </View>
  );
}

function Highlight({ text }: { text: string }) {
  return (
    <View style={s.highlight}>
      <Text style={s.highlightText}>{text}</Text>
    </View>
  );
}

export default function LiteReportDocument({ input, cards, lite }: Props) {
  ensureFontsRegistered();
  const nameLabel = input.name?.trim() ? `${input.name.trim()}님` : "내담자님";
  const p = getCardById(cards.personality);
  const so = getCardById(cards.soul);
  const y = getCardById(cards.thisYear);
  const same = cards.personality === cards.soul;
  // 카드 설명이 긴 조합이면 카드 그림을 조금 줄여 한 쪽에 맞춘다.
  const descLen = [p, so].filter((c, i, a) => a.indexOf(c) === i).reduce((n, c) => n + c.imagery.length + (CARD_SYMBOL_MEANING[c.id]?.length ?? 0), 0);
  const cardW = descLen > 330 ? "12%" : "20%";
  const period = personalYearPeriod(cards.anchorYear, input.birth.month, input.birth.day);
  const birthdayLabel = `${input.birth.month}월 ${input.birth.day}일`;

  return (
    <Document title={`${nameLabel} · 윤슬의 수비학 타로 상담 리포트`}>
      <CoverPage nameLabel={nameLabel} consultDate={input.consultDate} lite />

      {/* 2쪽: 3줄 요약 */}
      <Page size="A4" style={s.page}>
        <PageHead title={`먼저, 세 줄로 보는 ${nameLabel}의 이야기`} />
        {(["타고난 기질", "올해의 핵심", "지금 먼저 할 것"] as const).map((tag, i) => (
          <View key={tag} style={s.summaryBox} wrap={false}>
            <Text style={s.summaryTag}>
              {i + 1}. {tag}
            </Text>
            <Text style={s.summaryText}>{lite.summary[i]}</Text>
          </View>
        ))}
        <Text style={[s.small, { marginTop: 6 }]}>자세한 내용은 다음 쪽부터 카드와 함께 이어져요.</Text>
        <PageNo />
      </Page>

      {/* 3쪽: 타고난 나의 카드 (그림 묘사는 이 쪽에만) */}
      <Page size="A4" style={s.page}>
        <PageHead
          title="타고난 나의 카드"
          sub={`생년월일 ${input.birth.year}.${input.birth.month}.${input.birth.day}  ·  상담 기준일 ${input.consultDate}`}
        />
        <View style={s.cardRow}>
          <View style={[s.cardCol, { width: cardW }]}>
            <Text style={s.cardRole}>성격카드</Text>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- @react-pdf/renderer Image, not an HTML img */}
            <Image src={withBasePath(p.image)} style={s.cardImg} />
            <Text style={s.cardName}>
              {p.id}. {p.nameKo}
            </Text>
          </View>
          <View style={[s.cardCol, { width: cardW }]}>
            <Text style={s.cardRole}>영혼카드</Text>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- @react-pdf/renderer Image, not an HTML img */}
            <Image src={withBasePath(so.image)} style={s.cardImg} />
            <Text style={s.cardName}>
              {so.id}. {so.nameKo}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 22, justifyContent: "center" }}>
          <View style={{ width: descLen > 330 ? "46%" : "44%" }}>
            <Text style={s.roleText}>{ROLE_PERSONALITY}</Text>
          </View>
          <View style={{ width: descLen > 330 ? "46%" : "44%" }}>
            <Text style={s.roleText}>{ROLE_SOUL}</Text>
          </View>
        </View>
        <View style={s.imageryBox} wrap={false}>
          {(same ? [p] : [p, so]).map((c, i) => (
            <View key={c.id} style={i > 0 ? { marginTop: 8 } : undefined}>
              <Text style={s.calloutLabel}>
                {`${same ? "" : (i === 0 ? "성격카드 " : "영혼카드 ")}${c.nameKo}  ·  ${c.keywords.join(" · ")}`}
              </Text>
              <Text style={s.imageryText}>{c.imagery}</Text>
              <Text style={[s.imageryText, { color: ROSE_DARK, marginTop: 2 }]}>{CARD_SYMBOL_MEANING[c.id]}</Text>
            </View>
          ))}
        </View>
        <PageNo />
      </Page>

      {/* 4쪽: 성격 분석 */}
      <Page size="A4" style={s.page}>
        <PageHead title="타고난 나 · 성격과 영혼" />
        <Highlight text={lite.core.highlight} />
        {lite.core.sameCardNote ? (
          <View style={s.callout} wrap={false}>
            <Text style={s.calloutLabel}>성격카드와 영혼카드가 같은 카드예요</Text>
            <Text style={s.body}>{lite.core.sameCardNote}</Text>
          </View>
        ) : null}
        <Part label="타고난 강점" text={lite.core.strengths} />
        <Part label="주의해야 할 성향" text={lite.core.cautions} />
        <Part label="강점을 발휘하기 좋은 환경" text={lite.core.environment} />
        <PageNo />
      </Page>

      {/* 5쪽: 올해카드 */}
      <Page size="A4" style={s.page}>
        <PageHead title="올해의 카드" />
        <Text style={s.sub}>
          올해카드는 1월~12월이 아니라 {nameLabel}의 생일({birthdayLabel})을 기준으로 바뀌어요. 생일부터 다음 생일
          전날까지가 한 해예요.
        </Text>
        <View style={{ alignItems: "center" }}>
          <View style={{ width: "17%", alignItems: "center" }}>
            <Text style={s.cardRole}>올해카드</Text>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- @react-pdf/renderer Image, not an HTML img */}
            <Image src={withBasePath(y.image)} style={s.cardImg} />
            <Text style={s.cardName}>
              {y.id}. {y.nameKo}
            </Text>
          </View>
          <Text style={s.periodLine}>
            {period}
            {"\n"}
            {y.yearCardTheme.title}
          </Text>
        </View>
        <View style={s.kwRow} wrap={false}>
          <View style={s.kwBox}>
            <Text style={s.kwTitle}>활용할 에너지</Text>
            <Text style={s.kwWords}>{lite.year.energyKeywords.join(" · ")}</Text>
            <Text style={s.kwNote}>{lite.year.energyNote}</Text>
          </View>
          <View style={s.kwBoxCaution}>
            <Text style={s.kwTitle}>주의할 부분</Text>
            <Text style={s.kwWords}>{lite.year.cautionKeywords.join(" · ")}</Text>
            <Text style={s.kwNote}>{lite.year.cautionNote}</Text>
          </View>
        </View>
        <View style={s.imageryBox} wrap={false}>
          <Text style={s.calloutLabel}>카드 그림</Text>
          <Text style={s.imageryText}>{y.imagery}</Text>
          <Text style={[s.imageryText, { color: ROSE_DARK, marginTop: 2 }]}>{CARD_SYMBOL_MEANING[y.id]}</Text>
        </View>
        <PageNo />
      </Page>

      {/* 6쪽: 올해의 메시지 */}
      <Page size="A4" style={s.page}>
        <PageHead title="올해의 메시지" />
        <Highlight text={lite.year.highlight} />
        <Part label="올해의 핵심 주제" text={lite.year.theme} />
        <Part label="활용하면 좋은 기회" text={lite.year.opportunity} />
        <Part label="주의해야 할 선택" text={lite.year.choice} />
        <PageNo />
      </Page>

      {/* 7쪽: 실천 사항 + 안내 */}
      <Page size="A4" style={s.page}>
        <PageHead title="올해 해볼 만한 세 가지" />
        {lite.actions.map((a, i) => (
          <View key={i} style={s.action} wrap={false}>
            <View style={s.checkBox} />
            <Text style={s.actionText}>{a}</Text>
          </View>
        ))}
        <View style={{ marginTop: 8 }}>
          <Text style={s.body}>{lite.closing}</Text>
        </View>
        <View style={{ alignItems: "center", marginTop: 12 }}>
          <RippleOrnament />
        </View>
        <View style={s.counselor} wrap={false}>
          <Text style={s.calloutLabel}>상담사 안내</Text>
          <Text style={s.small}>
            {COUNSELOR_INFO.name}
            {COUNSELOR_INFO.contact ? `  ·  ${COUNSELOR_INFO.contact}` : ""}
          </Text>
          <Text style={[s.small, { marginTop: 4 }]}>{COUNSELOR_INFO.intro}</Text>
          {LITE_NEXT_STEP ? <Text style={[s.small, { marginTop: 4 }]}>{LITE_NEXT_STEP}</Text> : null}
        </View>
        <Text style={[s.small, { marginTop: 14 }]}>{DISCLAIMER}</Text>
        <PageNo />
      </Page>
    </Document>
  );
}
