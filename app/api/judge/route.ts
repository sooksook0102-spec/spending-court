import { NextRequest, NextResponse } from "next/server";

export interface VerdictResult {
  caseNumber: string;
  itemSummary: string;
  amount: number;
  verdict: "GUILTY" | "NOT_GUILTY";
  crimeTitle: string;
  severityGrade: string;
  laborHoursText: string;
  gukbapCount: number;
  judgeComment: string;
  lawyerDefense: string;
  isDemo?: boolean;
}

function safeParseJson<T>(raw: string): T | null {
  try {
    const cleaned = raw
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

function formatLaborHours(amount: number, hourlyWage: number) {
  const safeWage = Math.max(1000, hourlyWage || 10320);
  const totalMinutes = Math.round((amount / safeWage) * 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}시간 ${minutes}분 노역`;
}

function buildMockVerdict(hourlyWage: number): VerdictResult {
  const amount = 34500;
  return {
    caseNumber: `2026고단-${Math.floor(1000 + Math.random() * 9000)}`,
    itemSummary: "심야 배달 치킨 + 치즈볼 + 배달팁",
    amount,
    verdict: "GUILTY",
    crimeTitle: "심야 탄수화물 헌납죄",
    severityGrade: "S급 상습범",
    laborHoursText: formatLaborHours(amount, hourlyWage),
    gukbapCount: Number((amount / 10000).toFixed(1)),
    judgeComment:
      "주문: 피고인은 '오늘 하루 고생했다'는 상습적 궤변으로 34,500원을 결제하였는바, 통장 잔고와 내일 아침 붓기에 대한 미필적 고의가 명백히 인정된다.",
    lawyerDefense:
      "존경하는 재판장님, 이 지출은 야식이 아니라 피고인의 멘탈 붕괴를 막은 긴급 심리치료비이자 치즈볼 결단력으로 입증된 대성할 배포의 증거입니다.",
    isDemo: true,
  };
}

const systemInstruction = `
당신은 '과소비 대법원'의 판결문 작성기입니다.
목표: 한국 20대 커뮤니티·인스타 스토리 감성의 날카로운 B급 판결문과 억지 변론을 JSON으로만 출력합니다.

원칙:
1. 훈계, 도덕적 설교, "통장 잔고를 아끼세요", "정상참작" 같은 교과서 표현 금지.
2. 이미지에서 포착한 금액·품목·배달팁/수수료 중 가장 뼈 때리는 1개를 첫 문장에 인용.
3. judgeComment: 공문서 어미(~처한다, ~인정된다)를 쓰되 비유는 생활밀착형·현실적으로.
4. lawyerDefense: 죄질을 인정하지 않는 뻔뻔한 논리 도약(건강·생산성·미래투자 프레임).
5. crimeTitle은 18자 이내 명사형으로 끝냄.
`;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      imageBase64,
      mimeType,
      hourlyWage = 10320,
      useSample = false,
    } = body;

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (useSample || !apiKey) {
      return NextResponse.json(buildMockVerdict(hourlyWage));
    }

    if (!imageBase64 || !mimeType) {
      return NextResponse.json(
        { error: "결제 내역 이미지를 업로드해 주세요." },
        { status: 400 }
      );
    }

    const userPrompt = `
기준 시급: ${hourlyWage}원, 국밥 1그릇: 10,000원.
JSON 스키마:
{
  "itemSummary": "string",
  "amount": number,
  "verdict": "GUILTY" | "NOT_GUILTY",
  "crimeTitle": "string",
  "severityGrade": "S급 상습범" | "A급 충동범" | "B급 초범" | "무죄 청정인",
  "laborHoursText": "X시간 Y분 노역",
  "gukbapCount": number,
  "judgeComment": "string",
  "lawyerDefense": "string"
}
`;

    const requestPayload = {
      system_instruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          parts: [
            { text: userPrompt },
            {
              inline_data: {
                mime_type: mimeType,
                data: imageBase64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 1.0,
        maxOutputTokens: 1200,
      },
    };

    const callGemini = async (model: string, timeoutMs: number) => {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      try {
        return await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestPayload),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }
    };

    const startedAt = Date.now();
    const activeModel = "gemini-flash-lite-latest";
    let geminiRes: Response | null = null;

    try {
      geminiRes = await callGemini(activeModel, 25000);
      if (geminiRes.status === 503 || geminiRes.status === 429) {
        await new Promise((r) => setTimeout(r, 900));
        geminiRes = await callGemini(activeModel, 25000);
      }
    } catch {
      geminiRes = null;
    }
    
    console.log(
      `[judge full] ${activeModel} ${geminiRes?.status} in ${Date.now() - startedAt}ms`
    );

    if (!geminiRes || !geminiRes.ok) {
      const errText = geminiRes ? await geminiRes.text() : "No response";
      console.error("Gemini API error:", geminiRes?.status, errText);
      return NextResponse.json(
        { error: `AI 판결 생성 실패 (${geminiRes?.status ?? 500})` },
        { status: 500 }
      );
    }

    const geminiData = await geminiRes.json();
    const rawText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed =
      safeParseJson<Partial<VerdictResult>>(rawText ?? "") ?? {};

    const amount =
      Number(parsed.amount) > 0 ? Math.round(Number(parsed.amount)) : 32800;

    const result: VerdictResult = {
      caseNumber:
        parsed.caseNumber?.trim() ||
        `2026고단-${Math.floor(1000 + Math.random() * 9000)}`,
      itemSummary: parsed.itemSummary?.trim() || "결제 내역",
      amount,
      verdict: parsed.verdict === "NOT_GUILTY" ? "NOT_GUILTY" : "GUILTY",
      crimeTitle: parsed.crimeTitle?.trim() || "충동 결제 공범죄",
      severityGrade: parsed.severityGrade?.trim() || "A급 충동범",
      laborHoursText: formatLaborHours(amount, hourlyWage),
      gukbapCount: Number((amount / 10000).toFixed(1)),
      judgeComment: parsed.judgeComment?.trim() || "",
      lawyerDefense: parsed.lawyerDefense?.trim() || "",
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error("[judge full fatal]", error);
    return NextResponse.json(
      { error: "판결 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}