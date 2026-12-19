import { Document, Page, View, Text, Image, Font, StyleSheet, Svg, Path, Circle } from "@react-pdf/renderer";
import { getCardById } from "@/lib/cardData";
import { COUNSELOR_INFO, DISCLAIMER, LITE_NEXT_STEP, SHOW_CALC_PROCESS } from "@/lib/brand";
import { explainPersonalitySoul, explainYearCard } from "@/lib/numerology";
import { personalYearPeriod } from "@/lib/prompt";
import { withBasePath } from "@/lib/basePath";
import { groupSections } from "@/lib/sectionGrouping";
import type { AllCardsResult } from "@/lib/numerology";
import type { IntakeInput, NarrativeSection } from "@/lib/types";

let fontsRegistered = false;
export function ensureFontsRegistered() {
  if (fontsRegistered) return;
  Font.register({
    family: "NotoSerifKR",
    fonts: [
      { src: withBasePath("/fonts/NotoSerifKR-Regular.ttf"), fontWeight: "normal" },
      { src: withBasePath("/fonts/NotoSerifKR-Bold.ttf"), fontWeight: "bold" },
    ],
  });
  Font.register({
    family: "NanumMyeongjo",
    fonts: [
      { src: withBasePath("/fonts/NanumMyeongjo-Regular.ttf"), fontWeight: "normal" },
      { src: withBasePath("/fonts/NanumMyeongjo-Bold.ttf"), fontWeight: "bold" },
    ],
  });
  Font.register({
    family: "NanumGothic",
    fonts: [
      { src: withBasePath("/fonts/NanumGothic-Regular.ttf"), fontWeight: "normal" },
      { src: withBasePath("/fonts/NanumGothic-Bold.ttf"), fontWeight: "bold" },
    ],
  });
  // 긴 한글 문장 줄바꿈 시 단어(글자) 단위 하이픈 분리를 막는다.
  Font.registerHyphenationCallback((word) => [word]);
  fontsRegistered = true;
}

export const ROSE = "#B76E79";
export const ROSE_DARK = "#7E4550";
export const SAND_BG = "#FDFBF7";
export const SAND_LINE = "#EFE3D3";
export const INK = "#4A3B35";
export const INK_SOFT = "#7A6A5F";
export const INK_DEEP = "#2A1F1B";
export const META_GRAY = "#8C8C8C";
export const GLINT_GOLD = "#C9A15D";

const styles = StyleSheet.create({
  page: {
    backgroundColor: SAND_BG,
    fontFamily: "NotoSerifKR",
    color: INK,
    padding: 40,
    paddingBottom: 56,
    fontSize: 16,
    lineHeight: 1.6,
  },
  headerLabel: {
    fontSize: 13,
    letterSpacing: 2,
    color: ROSE,
    marginBottom: 5,
  },
  title: {
    fontSize: 30,
    fontWeight: "bold",
    color: INK,
    lineHeight: 1.3,
    marginBottom: 14,
  },
  subtitle: {
    fontSize: 14,
    color: INK_SOFT,
    marginBottom: 20,
  },
  pageHeading: {
    fontSize: 22,
    fontWeight: "bold",
    color: INK,
    textAlign: "center",
    marginBottom: 12,
  },
  yearNote: {
    fontSize: 14,
    color: INK_SOFT,
    textAlign: "center",
    marginBottom: 18,
  },
  cardRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 16,
    marginBottom: 20,
  },
  cardCol: {
    width: "30%",
    alignItems: "center",
  },
  cardColYear: {
    width: "25%",
    alignItems: "center",
  },
  cardColWide: {
    width: "22%",
    alignItems: "center",
  },
  cardRole: {
    fontSize: 13,
    color: ROSE_DARK,
    marginBottom: 4,
    textAlign: "center",
  },
  cardImage: {
    width: "100%",
    aspectRatio: 0.62,
    borderRadius: 4,
    marginBottom: 4,
  },
  cardName: {
    fontSize: 13,
    textAlign: "center",
    color: INK,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: SAND_LINE,
    marginVertical: 14,
  },
  sectionHeading: {
    fontSize: 19,
    fontWeight: "bold",
    color: ROSE_DARK,
    marginBottom: 9,
  },
  sectionBody: {
    fontSize: 17,
    color: INK,
    marginBottom: 18,
    textAlign: "justify",
  },
  closing: {
    fontSize: 15,
    color: INK_SOFT,
    marginTop: 6,
    textAlign: "justify",
  },
  questionText: {
    fontSize: 14,
    color: ROSE_DARK,
    fontWeight: "bold",
    marginBottom: 8,
  },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 40,
    right: 40,
    fontSize: 11,
    color: INK_SOFT,
    textAlign: "center",
  },
  cardMeta: {
    fontSize: 10.5,
    color: INK_SOFT,
    textAlign: "center",
    marginTop: 2,
    lineHeight: 1.4,
  },
  infoBox: {
    borderWidth: 1,
    borderColor: SAND_LINE,
    borderRadius: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginTop: 10,
  },
  infoLabel: {
    fontSize: 11.5,
    fontWeight: "bold",
    color: ROSE_DARK,
    marginBottom: 4,
  },
  infoLine: {
    fontSize: 11.5,
    color: INK,
    lineHeight: 1.55,
    marginBottom: 3,
  },
  summaryLine: {
    fontSize: 18,
    color: INK,
    lineHeight: 1.6,
    marginBottom: 16,
  },
  summaryNum: {
    fontSize: 18,
    fontWeight: "bold",
    color: ROSE,
  },
  checkLine: {
    fontSize: 15,
    color: INK,
    lineHeight: 1.6,
    marginBottom: 10,
  },
  smallNote: {
    fontSize: 12,
    color: INK_SOFT,
    lineHeight: 1.6,
    marginBottom: 4,
  },
  coverPage: {
    backgroundColor: SAND_BG,
    fontFamily: "NanumGothic",
    padding: 56,
    flexDirection: "column",
  },
  coverRunningHead: {
    fontFamily: "NanumGothic",
    fontSize: 13,
    letterSpacing: 3,
    color: ROSE_DARK,
    textAlign: "center",
  },
  coverBlock: {
    alignItems: "center",
  },
  coverTitle: {
    fontFamily: "NanumMyeongjo",
    fontWeight: "bold",
    fontSize: 39,
    color: INK_DEEP,
    textAlign: "center",
    marginTop: 14,
    marginBottom: 14,
  },
  coverSubtitle: {
    fontFamily: "NanumMyeongjo",
    fontSize: 18,
    color: ROSE_DARK,
    textAlign: "center",
    letterSpacing: 0.5,
  },
  coverDateLabel: {
    fontFamily: "NanumGothic",
    fontSize: 15,
    color: META_GRAY,
    textAlign: "center",
    letterSpacing: 0.5,
  },
  coverFooterLine: {
    fontFamily: "NanumGothic",
    fontSize: 12,
    color: INK_SOFT,
    textAlign: "center",
    marginTop: 4,
  },
});

function Footer() {
  return (
    <Text style={styles.footer} fixed>
      윤슬의 수비학 타로 상담 리포트 · 본 리포트는 성찰과 위로를 위한 참고 자료입니다.
    </Text>
  );
}

/**
 * "윤슬"(햇빛에 반짝이는 잔물결) 모티프의 절제된 장식.
 * 얇은 물결 선 두 줄 + 옅은 빛 알갱이(작은 점) 몇 개로만 구성해 과하지 않게 표현한다.
 */
export function RippleOrnament() {
  return (
    <Svg width="220" height="30" viewBox="0 0 220 30">
      <Path
        d="M0 14 C 18 4, 36 4, 55 14 S 92 24, 110 14 S 147 4, 165 14 S 202 24, 220 14"
        stroke={ROSE}
        strokeWidth={0.8}
        strokeOpacity={0.55}
        fill="none"
      />
      <Path
        d="M10 21 C 28 13, 46 13, 64 21 S 100 29, 118 21 S 155 13, 173 21 S 209 29, 220 22"
        stroke={ROSE_DARK}
        strokeWidth={0.6}
        strokeOpacity={0.3}
        fill="none"
      />
      <Circle cx={30} cy={8} r={1.1} fill={GLINT_GOLD} fillOpacity={0.55} />
      <Circle cx={78} cy={6} r={0.7} fill={ROSE} fillOpacity={0.45} />
      <Circle cx={128} cy={9} r={0.9} fill={GLINT_GOLD} fillOpacity={0.4} />
      <Circle cx={172} cy={6} r={0.6} fill={ROSE_DARK} fillOpacity={0.4} />
      <Circle cx={200} cy={9} r={1} fill={ROSE} fillOpacity={0.4} />
    </Svg>
  );
}

export function CoverPage({
  nameLabel,
  consultDate,
  lite,
}: {
  nameLabel: string;
  consultDate: string;
  lite: boolean;
}) {
  return (
    <Page size="A4" style={styles.coverPage}>
      <Text style={styles.coverRunningHead}>윤 슬 의 수 비 학 타 로 상 담 리 포 트</Text>

      <View style={{ flex: 1.3 }} />

      <View style={styles.coverBlock}>
        <RippleOrnament />
        <Text style={styles.coverTitle}>{nameLabel}의 이야기</Text>
        <Text style={styles.coverSubtitle}>
          {lite ? "타고난 나, 그리고 올해의 흐름" : "타고난 나, 그리고 3년의 흐름"}
        </Text>
      </View>

      <View style={{ flex: 1 }} />

      <View style={styles.coverBlock}>
        <Text style={styles.coverDateLabel}>상담 기준일 {consultDate}</Text>
      </View>

      <View style={{ flex: 0.7 }} />

      <View style={styles.coverBlock}>
        <Text style={styles.coverFooterLine}>본 리포트는 성찰과 위로를 위한 참고 자료입니다</Text>
        <Text style={styles.coverFooterLine}>카드 해석은 고유의 수비학 체계를 바탕으로 합니다</Text>
      </View>
    </Page>
  );
}

function SectionBlock({ section }: { section: NarrativeSection }) {
  return (
    <View>
      {/* minPresenceAhead: 소제목 바로 아래에 본문이 최소한 어느 정도는 따라올 공간이
          없으면(페이지 끝에 아슬아슬하게 걸리면) 소제목만 혼자 페이지 하단에 남고
          본문 전체가 통째로 다음 페이지로 넘어가 버려 그 밑에 큰 공백이 생기는
          문제가 실제로 있었다. 소제목에 minPresenceAhead를 주면, 그만큼의 공간이
          뒤따르지 않을 땐 소제목 자체가 다음 페이지로 넘어가 본문과 함께 시작된다.
          (반대로 공간이 충분할 땐 평소처럼 같은 페이지에서 이어진다 — 직접 재현
          테스트로 두 경우 모두 확인함.) */}
      <Text style={styles.sectionHeading} minPresenceAhead={200}>
        {section.heading}
      </Text>
      <Text style={styles.sectionBody}>{section.body}</Text>
    </View>
  );
}

/** 카드 아래 그림 묘사 + 키워드 한 블록 */
function CardNotes({
  ids,
  showImagery = true,
}: {
  ids: { id: number; role: string }[];
  showImagery?: boolean;
}) {
  return (
    <View style={styles.infoBox}>
      <Text style={styles.infoLabel}>{showImagery ? "카드 그림과 키워드" : "카드 키워드"}</Text>
      {ids.map(({ id, role }) => {
        const card = getCardById(id);
        return (
          <View key={role} style={{ marginBottom: 5 }}>
            <Text style={styles.infoLine}>
              {role} {card.id}. {card.nameKo} — {card.keywords.join(" · ")}
            </Text>
            {showImagery ? (
              <Text style={[styles.infoLine, { color: INK_SOFT }]}>{card.imagery}</Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function CalcBox({ lines }: { lines: string[] }) {
  return (
    <View style={styles.infoBox}>
      <Text style={styles.infoLabel}>카드 계산 과정</Text>
      {lines.map((l, i) => (
        <Text key={i} style={styles.infoLine}>
          {l}
        </Text>
      ))}
    </View>
  );
}

type Props = {
  input: IntakeInput;
  cards: AllCardsResult;
  sections: NarrativeSection[];
  closing: string;
  summary?: string[];
  actions?: string[];
};

export default function ReportDocument({
  input,
  cards,
  sections,
  closing,
  summary,
  actions,
}: Props) {
  ensureFontsRegistered();
  const nameLabel = input.name?.trim() ? `${input.name.trim()}님` : "내담자님";

  const {
    core: coreSections,
    flow: flowSections,
    question: questionSections,
    other: otherSections,
  } = groupSections(sections, input.questions);

  const hasQuestionPage = questionSections.length > 0;
  const birthdayLabel = `${input.birth.month}월 ${input.birth.day}일`;
  const lite = input.edition === "lite";
  const { month, day } = input.birth;
  const period = (offset: number) => personalYearPeriod(cards.anchorYear + offset, month, day);
  const calcPS = explainPersonalitySoul(input.birth);
  const sameCore = cards.personality === cards.soul;
  const yearCards = (
    lite
      ? [{ id: cards.thisYear, role: "올해카드", offset: 0 }]
      : [
          { id: cards.lastYear, role: "작년카드", offset: -1 },
          { id: cards.thisYear, role: "올해카드", offset: 0 },
          { id: cards.nextYear, role: "내년카드", offset: 1 },
        ]
  ).map((c) => ({ ...c, period: period(c.offset) }));
  const yearTitle = lite ? "올해의 흐름" : "3년의 흐름 — 작년 · 올해 · 내년";

  return (
    <Document title={`${nameLabel} · 윤슬의 수비학 타로 상담 리포트`}>
      {/* 표지 */}
      <CoverPage nameLabel={nameLabel} consultDate={input.consultDate} lite={lite} />

      {/* 3줄 요약 */}
      {summary && summary.length > 0 && (
        <Page size="A4" style={styles.page}>
          <Text style={styles.headerLabel}>윤슬의 수비학 타로 상담 리포트</Text>
          <Text style={styles.pageHeading}>먼저, 세 줄로 보는 {nameLabel}의 이야기</Text>
          <View style={styles.divider} />
          <View style={{ flex: 0.6 }} />
          {summary.map((line, i) => (
            <Text key={i} style={styles.summaryLine}>
              <Text style={styles.summaryNum}>{i + 1}. </Text>
              {line}
            </Text>
          ))}
          <View style={{ flex: 1 }} />
          <Text style={styles.smallNote}>
            자세한 이야기는 다음 페이지부터 카드와 함께 이어집니다.
          </Text>
          <Footer />
        </Page>
      )}

      {/* 1페이지: 타고난 나 — 카드 스프레드만 (설명은 다음 페이지) */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.headerLabel}>윤슬의 수비학 타로 상담 리포트</Text>
        <Text style={styles.title}>{nameLabel}의 이야기</Text>
        <Text style={styles.subtitle}>
          생년월일 {input.birth.year}.{input.birth.month}.{input.birth.day}
          {"   "}·{"   "}상담 기준일 {input.consultDate}
        </Text>

        <Text style={styles.pageHeading}>타고난 나 — 성격과 영혼</Text>

        <View style={{ flex: 0.4 }} />

        <View style={styles.coverBlock}>
          <RippleOrnament />
        </View>
        <View style={[styles.cardRow, { marginTop: 18 }]}>
          <View style={styles.cardColWide}>
            <Text style={styles.cardRole}>성격카드</Text>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- @react-pdf/renderer Image, not an HTML img */}
            <Image src={withBasePath(getCardById(cards.personality).image)} style={styles.cardImage} />
            <Text style={styles.cardName}>
              {getCardById(cards.personality).id}. {getCardById(cards.personality).nameKo}
            </Text>
          </View>
          <View style={styles.cardColWide}>
            <Text style={styles.cardRole}>영혼카드</Text>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- @react-pdf/renderer Image, not an HTML img */}
            <Image src={withBasePath(getCardById(cards.soul).image)} style={styles.cardImage} />
            <Text style={styles.cardName}>
              {getCardById(cards.soul).id}. {getCardById(cards.soul).nameKo}
            </Text>
          </View>
        </View>

        <CardNotes
          ids={
            sameCore
              ? [{ id: cards.personality, role: "성격·영혼카드" }]
              : [
                  { id: cards.personality, role: "성격카드" },
                  { id: cards.soul, role: "영혼카드" },
                ]
          }
        />
        {SHOW_CALC_PROCESS && (
          <CalcBox lines={[`성격카드  ${calcPS.personality}`, `영혼카드  ${calcPS.soul}`]} />
        )}

        <View style={{ flex: 1 }} />

        <Footer />
      </Page>

      {/* 2페이지: 타고난 나 — 설명 (카드와 같은 페이지에 억지로 욱여넣지 않고
          분리해서, 실제 AI 서사처럼 글이 길 때도 카드가 텅 빈 페이지에 덩그러니
          남지 않고 설명이 온전한 한 페이지를 차지하도록 한다). */}
      <Page size="A4" style={styles.page} wrap>
        <Text style={styles.headerLabel}>윤슬의 수비학 타로 상담 리포트</Text>
        <Text style={styles.pageHeading}>타고난 나 — 성격과 영혼</Text>
        <View style={styles.divider} />

        {coreSections.map((s, i) => (
          <SectionBlock key={i} section={s} />
        ))}

        <Footer />
      </Page>

      {/* 3페이지: 년도카드 스프레드 (정식 3장 / 라이트 1장) */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.headerLabel}>윤슬의 수비학 타로 상담 리포트</Text>
        <Text style={styles.pageHeading}>{yearTitle}</Text>
        <Text style={styles.yearNote}>
          {lite ? "올해카드는" : "이 세 장은"} 1월~12월 달력이 아니라 {nameLabel}의 생일({birthdayLabel})을
          기준으로 나뉘어요. 생일부터 다음 생일 전날까지가 한 해로 이어집니다.
        </Text>

        <View style={{ flex: 0.3 }} />

        <View style={styles.coverBlock}>
          <RippleOrnament />
        </View>
        <View style={[styles.cardRow, { marginTop: 14 }]}>
          {yearCards.map((c) => {
            const card = getCardById(c.id);
            return (
              <View key={c.role} style={lite ? styles.cardColWide : styles.cardColYear}>
                <Text style={styles.cardRole}>{c.role}</Text>
                {/* eslint-disable-next-line jsx-a11y/alt-text -- @react-pdf/renderer Image, not an HTML img */}
                <Image src={withBasePath(card.image)} style={styles.cardImage} />
                <Text style={styles.cardName}>
                  {card.id}. {card.nameKo}
                </Text>
                <Text style={styles.cardMeta}>{c.period}</Text>
                <Text style={styles.cardMeta}>{card.yearCardTheme.title}</Text>
                {!lite && (
                  <Text style={[styles.cardMeta, { color: ROSE_DARK }]}>
                    {card.keywords.join(" · ")}
                  </Text>
                )}
              </View>
            );
          })}
        </View>

        {/* 정식(3장)은 키워드를 카드 아래에 바로 적고 그림 묘사는 각 흐름 본문 첫 문장에서
            다룬다 — 세 장의 그림 설명까지 넣으면 한 페이지를 넘친다. 라이트(1장)는 그림까지 표시. */}
        {lite && <CardNotes ids={yearCards.map((c) => ({ id: c.id, role: c.role }))} />}
        {SHOW_CALC_PROCESS && (
          <CalcBox
            lines={yearCards.map(
              (c) => `${c.role}  ${explainYearCard(cards.anchorYear + c.offset, month, day)}`
            )}
          />
        )}

        <View style={{ flex: 1 }} />

        <Footer />
      </Page>

      {/* 4페이지: 3년의 흐름 — 설명 */}
      <Page size="A4" style={styles.page} wrap>
        <Text style={styles.headerLabel}>윤슬의 수비학 타로 상담 리포트</Text>
        <Text style={styles.pageHeading}>{yearTitle}</Text>
        <View style={styles.divider} />

        {flowSections.map((s, i) => (
          <SectionBlock key={i} section={s} />
        ))}

        {otherSections.map((s, i) => (
          <SectionBlock key={`other-${i}`} section={s} />
        ))}

        {!hasQuestionPage && (
          <>
            <View style={styles.divider} />
            <Text style={styles.closing}>{closing}</Text>
          </>
        )}

        <Footer />
      </Page>

      {/* 5페이지: 질문에 대한 답 (질문이 있을 때만) */}
      {hasQuestionPage && (
        <Page size="A4" style={styles.page} wrap>
          <Text style={styles.headerLabel}>윤슬의 수비학 타로 상담 리포트</Text>
          <Text style={styles.pageHeading}>궁금하셨던 점에 대한 답</Text>
          <View style={styles.divider} />

          {questionSections.map((s, i) => (
            <SectionBlock key={i} section={s} />
          ))}

          <View style={styles.divider} />
          <Text style={styles.closing}>{closing}</Text>

          <Footer />
        </Page>
      )}

      {/* 마지막 페이지: 실천 체크리스트 · 상담사 소개 · 안내 */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.headerLabel}>윤슬의 수비학 타로 상담 리포트</Text>
        <Text style={styles.pageHeading}>오늘부터 해볼 세 가지</Text>
        <View style={styles.divider} />
        {(actions ?? []).map((a, i) => (
          <View key={i} style={{ flexDirection: "row", alignItems: "flex-start", marginBottom: 4 }}>
            {/* 한글 폰트에 □ 글리프가 없어 깨지므로 테두리 상자를 직접 그린다 */}
            <View
              style={{
                width: 12,
                height: 12,
                borderWidth: 1,
                borderColor: ROSE_DARK,
                marginTop: 6,
                marginRight: 10,
              }}
            />
            <Text style={[styles.checkLine, { flex: 1 }]}>{a}</Text>
          </View>
        ))}
        <Text style={[styles.smallNote, { marginTop: 6 }]}>
          올해카드는 {period(0)} 동안 이어지고,
          {lite ? "" : ` ${period(1).split(" ~ ")[0]}부터는 내년카드(${getCardById(cards.nextYear).nameKo})의 흐름으로 넘어가요.`}
          {lite ? ` 다음 생일(${period(1).split(" ~ ")[0]})부터 새 카드의 흐름이 시작돼요.` : ""}
        </Text>

        <View style={{ flex: 1 }} />

        <View style={styles.infoBox}>
          <Text style={styles.infoLabel}>상담사 소개</Text>
          <Text style={styles.infoLine}>{COUNSELOR_INFO.name}</Text>
          <Text style={styles.infoLine}>{COUNSELOR_INFO.intro}</Text>
          {COUNSELOR_INFO.contact ? (
            <Text style={styles.infoLine}>문의 {COUNSELOR_INFO.contact}</Text>
          ) : null}
          {lite && LITE_NEXT_STEP ? (
            <Text style={[styles.infoLine, { marginTop: 6 }]}>{LITE_NEXT_STEP}</Text>
          ) : null}
        </View>
        <Text style={[styles.smallNote, { marginTop: 12 }]}>{DISCLAIMER}</Text>

        <Footer />
      </Page>
    </Document>
  );
}
