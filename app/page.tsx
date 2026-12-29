"use client";

import { useState, useRef, useEffect, ChangeEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toPng } from "html-to-image";
import {
  Scale,
  Upload,
  Sparkles,
  Download,
  RotateCcw,
  ShieldCheck,
  Clock,
  Utensils,
  FileWarning,
  Volume2,
  VolumeX,
  Share2,
} from "lucide-react";
import type { VerdictResult } from "./api/judge/route";
import { unlockAudio, playTypeClick, playStampImpact } from "../lib/sound";

type Stage = "upload" | "judging" | "verdict";

const LOADING_LOGS = [
  "증거물(결제 내역·옵션·배달팁) 정밀 판독 중...",
  "통장 잔고 및 노역 환산표 대조 중...",
  "대법관 팩폭 초안 및 억지 변론서 작성 중...",
  "최종 판결문 날인 대기 중 (고품질 모드라 시간이 걸릴 수 있습니다)...",
];

async function compressImageToBase64(
  file: File,
  maxSide = 1600
): Promise<{ previewUrl: string; base64: string; mimeType: string }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx?.drawImage(bitmap, 0, 0, width, height);

  const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
  return {
    previewUrl: dataUrl,
    base64: dataUrl.split(",")[1],
    mimeType: "image/jpeg",
  };
}

export default function SpendingCourtPage() {
  const [stage, setStage] = useState<Stage>("upload");
  const [hourlyWage, setHourlyWage] = useState<number>(10320);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imagePayload, setImagePayload] = useState<{
    base64: string;
    mimeType: string;
  } | null>(null);
  const [verdict, setVerdict] = useState<VerdictResult | null>(null);
  const [showDefense, setShowDefense] = useState<boolean>(false);
  const [loadingStep, setLoadingStep] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savingMode, setSavingMode] = useState<"card" | "story" | null>(null);
  const [soundOn, setSoundOn] = useState<boolean>(true);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (stage !== "verdict" || !verdict) return;
    const impactTimer = setTimeout(() => {
      if (soundOn) {
        playStampImpact();
      } else if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate([35, 25, 80]);
      }
    }, 280);

    return () => clearTimeout(impactTimer);
  }, [stage, verdict, soundOn]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);
    try {
      const compressed = await compressImageToBase64(file, 1600);
      setPreviewUrl(compressed.previewUrl);
      setImagePayload({
        base64: compressed.base64,
        mimeType: compressed.mimeType,
      });
    } catch {
      setErrorMsg("이미지를 처리하는 중 오류가 발생했습니다.");
    }
  };

  const runTrial = async (useSample = false) => {
    if (!useSample && !imagePayload) {
      setErrorMsg("결제 내역이나 영수증 캡처를 먼저 올려주세요.");
      return;
    }

    if (soundOn) {
      unlockAudio();
      playTypeClick();
    }

    setErrorMsg(null);
    setShowDefense(false);
    setStage("judging");
    setLoadingStep(0);

    const timer = setInterval(() => {
      setLoadingStep((prev) => {
        if (prev < LOADING_LOGS.length - 1) {
          if (soundOn) playTypeClick();
          return prev + 1;
        }
        return prev;
      });
    }, 1400);

    try {
      const res = await fetch("/api/judge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: imagePayload?.base64,
          mimeType: imagePayload?.mimeType,
          hourlyWage,
          useSample,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "선고에 실패했습니다.");

      setVerdict(data);
      setStage("verdict");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "판결 중 오류가 발생했습니다."
      );
      setStage("upload");
    } finally {
      clearInterval(timer);
    }
  };

  const handleSaveImage = async (mode: "card" | "story") => {
    const targetNode = mode === "story" ? storyRef.current : cardRef.current;
    if (!targetNode || !verdict) return;

    try {
      setSavingMode(mode);
      const dataUrl = await toPng(targetNode, {
        pixelRatio: mode === "story" ? 2 : 2.5,
        backgroundColor: mode === "story" ? "#111111" : "#F7F6F2",
        cacheBust: true,
      });
      const link = document.createElement("a");
      link.download =
        mode === "story"
          ? `과소비대법원_스토리_${verdict.caseNumber}.png`
          : `과소비대법원_${verdict.caseNumber}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      setErrorMsg("이미지 저장 중 문제가 발생했습니다. 다시 시도해 주세요.");
    } finally {
      setSavingMode(null);
    }
  };

  const resetTrial = () => {
    setStage("upload");
    setVerdict(null);
    setShowDefense(false);
    setErrorMsg(null);
  };

  const isGuilty = verdict?.verdict === "GUILTY";

  return (
    <main className="min-h-dvh bg-[#EAE8E1] text-[#111111] flex justify-center selection:bg-[#111111] selection:text-[#F7F6F2]">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#F7F6F2] shadow-2xl flex flex-col justify-between px-5 py-7 border-x border-black/10">
        <header className="border-b-2 border-[#111111] pb-4">
          <div className="flex items-center justify-between text-[11px] font-mono tracking-widest text-neutral-500 uppercase">
            <span>SUPREME COURT OF SPENDING</span>
            <span>KR · EST. 2026</span>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
              <Scale className="w-6 h-6 stroke-[2.2]" />
              과소비 대법원
            </h1>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSoundOn((prev) => !prev)}
                aria-label="효과음 켜기 또는 끄기"
                className="w-8 h-8 rounded-full border border-black/20 flex items-center justify-center hover:bg-black/5 transition-colors"
              >
                {soundOn ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4 text-neutral-400" />
                )}
              </button>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full border border-[#111111]">
                제1형사부
              </span>
            </div>
          </div>
        </header>

        <div className="flex-1 flex flex-col justify-center py-6">
          <AnimatePresence mode="wait">
            {stage === "upload" && (
              <motion.section
                key="upload"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.22 }}
                className="space-y-5"
              >
                <div className="space-y-1">
                  <p className="text-xs font-mono text-neutral-500">
                    STEP 01 · 증거물 제출
                  </p>
                  <h2 className="text-xl font-bold leading-snug">
                    방금 긁은 결제 내역,
                    <br />
                    대법원의 심판을 받으세요.
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full relative overflow-hidden rounded-2xl border-2 border-dashed border-neutral-400 hover:border-[#111111] bg-white/75 transition-colors p-6 flex flex-col items-center justify-center gap-3 min-h-[210px] active:scale-[0.99]"
                >
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="업로드된 영수증"
                      className="max-h-[190px] rounded-lg object-contain shadow-sm"
                    />
                  ) : (
                    <>
                      <div className="w-12 h-12 rounded-full bg-[#111111] text-[#F7F6F2] flex items-center justify-center">
                        <Upload className="w-5 h-5" />
                      </div>
                      <div className="text-center">
                        <p className="font-bold text-sm">
                          영수증 · 배달앱 · 카드 결제 캡처 올리기
                        </p>
                        <p className="text-xs text-neutral-500 mt-1">
                          이미지는 판결 즉시 폐기되며 서버에 저장되지 않습니다
                        </p>
                      </div>
                    </>
                  )}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div className="rounded-xl bg-white border border-black/10 px-4 py-3 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-neutral-500">
                      노역 환산 기준 시급
                    </p>
                    <p className="text-[11px] text-neutral-400">
                      징역(노동 시간) 계산에 반영됩니다
                    </p>
                  </div>
                  <div className="flex items-center gap-1 font-mono font-bold">
                    <input
                      type="number"
                      value={hourlyWage}
                      onChange={(e) =>
                        setHourlyWage(Math.max(1000, Number(e.target.value)))
                      }
                      className="w-24 text-right bg-[#F7F6F2] rounded-lg px-2 py-1.5 text-sm border border-black/15 focus:outline-none focus:border-[#111111]"
                    />
                    <span className="text-xs">원</span>
                  </div>
                </div>

                {errorMsg && (
                  <p className="text-xs font-medium text-[#D92D20] flex items-center gap-1.5">
                    <FileWarning className="w-4 h-4 shrink-0" />
                    {errorMsg}
                  </p>
                )}

                <div className="space-y-2.5 pt-1">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={() => runTrial(false)}
                    className="w-full py-4 rounded-2xl bg-[#111111] text-[#F7F6F2] font-bold text-base shadow-lg hover:bg-neutral-800 transition-colors"
                  >
                    개정 및 판결 선고받기
                  </motion.button>

                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={() => runTrial(true)}
                    className="w-full py-3 rounded-2xl bg-transparent border border-black/20 text-neutral-700 font-semibold text-xs hover:bg-black/5 transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    캡처 없이 샘플 사건(새벽 치킨 34,500원)으로 체험하기
                  </motion.button>
                </div>
              </motion.section>
            )}

            {stage === "judging" && (
              <motion.section
                key="judging"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="py-12 space-y-6"
              >
                <div className="flex flex-col items-center text-center gap-4">
                  <motion.div
                    animate={{ rotate: [-8, 8, -8] }}
                    transition={{ repeat: Infinity, duration: 1.1 }}
                    className="w-16 h-16 rounded-2xl bg-[#111111] text-[#F7F6F2] flex items-center justify-center"
                  >
                    <Scale className="w-8 h-8" />
                  </motion.div>
                  <h2 className="text-lg font-black tracking-tight">
                    대법관 합의 심리 진행 중
                  </h2>
                </div>

                <div className="rounded-xl bg-white border border-black/15 p-4 font-mono text-xs space-y-2.5">
                  {LOADING_LOGS.slice(0, loadingStep + 1).map((log, idx) => (
                    <motion.p
                      key={log}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-center gap-2 text-neutral-700"
                    >
                      <span className="text-[#D92D20] font-bold">
                        [0{idx + 1}]
                      </span>
                      {log}
                    </motion.p>
                  ))}
                </div>
              </motion.section>
            )}

            {stage === "verdict" && verdict && (
              <motion.section
                key="verdict"
                initial={{ opacity: 0, y: 14 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  x: [0, 0, -5, 5, -3, 3, 0],
                }}
                transition={{
                  opacity: { duration: 0.22 },
                  x: { delay: 0.3, duration: 0.28 },
                }}
                className="space-y-4"
              >
                <div
                  ref={cardRef}
                  className="relative bg-[#F7F6F2] border-2 border-[#111111] rounded-xl p-5 space-y-4 overflow-hidden shadow-md"
                >
                  <motion.div
                    initial={{ scale: 2.8, opacity: 0, rotate: -24 }}
                    animate={{ scale: 1, opacity: 0.92, rotate: -12 }}
                    transition={{
                      delay: 0.26,
                      type: "spring",
                      stiffness: 460,
                      damping: 20,
                    }}
                    className={`pointer-events-none absolute top-11 right-4 border-[3px] rounded-lg px-3 py-1 text-center select-none ${
                      isGuilty
                        ? "border-[#D92D20] text-[#D92D20]"
                        : "border-emerald-700 text-emerald-700"
                    }`}
                  >
                    <p className="text-2xl font-black leading-none tracking-tighter">
                      {isGuilty ? "유 죄" : "무 죄"}
                    </p>
                    <p className="text-[9px] font-mono font-bold tracking-widest mt-0.5">
                      {isGuilty ? "GUILTY" : "NOT GUILTY"}
                    </p>
                  </motion.div>

                  <div className="border-b border-black/20 pb-3">
                    <p className="text-[11px] font-mono text-neutral-500">
                      사건번호 {verdict.caseNumber}
                      {verdict.isDemo && " · SAMPLE"}
                    </p>
                    <p className="text-xs font-semibold text-neutral-600 mt-1">
                      {verdict.itemSummary}
                    </p>
                    <p className="text-2xl font-black font-mono mt-0.5">
                      ₩{verdict.amount.toLocaleString()}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <span
                      className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded ${
                        isGuilty
                          ? "bg-[#D92D20] text-white"
                          : "bg-emerald-700 text-white"
                      }`}
                    >
                      {verdict.severityGrade}
                    </span>
                    <h3 className="text-xl font-black tracking-tight">
                      {verdict.crimeTitle}
                    </h3>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="bg-white border border-black/15 rounded-lg p-3">
                      <p className="text-[11px] text-neutral-500 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> 선고 형량
                      </p>
                      <p className="text-sm font-black font-mono mt-1">
                        {verdict.laborHoursText}
                      </p>
                    </div>
                    <div className="bg-white border border-black/15 rounded-lg p-3">
                      <p className="text-[11px] text-neutral-500 flex items-center gap-1">
                        <Utensils className="w-3.5 h-3.5" /> 국밥 환산
                      </p>
                      <p className="text-sm font-black font-mono mt-1">
                        국밥 {verdict.gukbapCount}그릇
                      </p>
                    </div>
                  </div>

                  <div className="bg-white/80 border-l-[3px] border-[#111111] pl-3 pr-2 py-2.5">
                    <p className="text-[10px] font-mono font-bold text-neutral-400 uppercase mb-1">
                      판결 요지 · RULING
                    </p>
                    <p className="text-[13px] leading-relaxed font-medium text-neutral-800">
                      {verdict.judgeComment}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-dashed border-black/20 flex items-center justify-between text-[10px] font-mono text-neutral-400">
                    <span>과소비 대법원 정식 판결문</span>
                    <span>SPENDING-COURT.APP</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      if (soundOn) playTypeClick();
                      setShowDefense((prev) => !prev);
                    }}
                    className="w-full py-3 px-4 rounded-xl bg-white border border-black/20 font-bold text-xs flex items-center justify-center gap-2 hover:bg-neutral-100 transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    {showDefense
                      ? "억지 변호 의견서 접기"
                      : "⚖️ 억지 변호사 선임하기 (내 소비 합리화 모드)"}
                  </motion.button>

                  <AnimatePresence>
                    {showDefense && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="rounded-xl bg-[#111111] text-[#F7F6F2] p-4 space-y-1.5">
                          <p className="text-[11px] font-mono text-emerald-400">
                            DEFENSE COUNSEL · 긴급 항소 변론서
                          </p>
                          <p className="text-[13px] leading-relaxed text-neutral-200">
                            “{verdict.lawyerDefense}”
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="space-y-2 pt-1">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={() => handleSaveImage("story")}
                    disabled={savingMode !== null}
                    className="w-full py-3.5 rounded-2xl bg-[#D92D20] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md"
                  >
                    <Share2 className="w-4 h-4" />
                    {savingMode === "story"
                      ? "9:16 스토리 카드 생성 중..."
                      : "인스타 스토리 9:16 카드 저장"}
                  </motion.button>

                  <div className="grid grid-cols-2 gap-2">
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={() => handleSaveImage("card")}
                      disabled={savingMode !== null}
                      className="py-3 rounded-xl bg-white border border-black/20 text-[#111111] font-bold text-xs flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {savingMode === "card" ? "저장 중..." : "판결문만 저장"}
                    </motion.button>

                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={resetTrial}
                      className="py-3 rounded-xl bg-[#111111] text-white font-bold text-xs flex items-center justify-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      다른 사건 심리
                    </motion.button>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </div>

        <footer className="text-center text-[11px] text-neutral-400 font-mono pt-3 border-t border-black/10">
          본 판결은 법적 효력이 없으며 통장 보호 목적으로 발행됩니다.
        </footer>
      </div>

      {verdict && (
        <div className="fixed -left-[9999px] top-0 pointer-events-none">
          <div
            ref={storyRef}
            style={{ width: 540, height: 960 }}
            className="bg-[#111111] p-8 flex flex-col justify-between text-[#111111]"
          >
            <div className="flex items-center justify-between text-[#F7F6F2]/70 font-mono text-xs tracking-widest">
              <span>SUPREME COURT OF SPENDING</span>
              <span>OFFICIAL VERDICT</span>
            </div>

            <div className="relative bg-[#F7F6F2] rounded-2xl p-8 space-y-6 border-2 border-white/20 shadow-2xl">
              <div
                className={`absolute top-12 right-7 border-[4px] rounded-xl px-4 py-1.5 text-center -rotate-12 ${
                  isGuilty
                    ? "border-[#D92D20] text-[#D92D20]"
                    : "border-emerald-700 text-emerald-700"
                }`}
              >
                <p className="text-4xl font-black leading-none tracking-tighter">
                  {isGuilty ? "유 죄" : "무 죄"}
                </p>
                <p className="text-[11px] font-mono font-bold tracking-widest mt-1">
                  {isGuilty ? "GUILTY" : "NOT GUILTY"}
                </p>
              </div>

              <div className="border-b-2 border-[#111111] pb-5">
                <p className="text-xs font-mono text-neutral-500">
                  사건번호 {verdict.caseNumber}
                </p>
                <p className="text-base font-bold text-neutral-600 mt-2">
                  {verdict.itemSummary}
                </p>
                <p className="text-4xl font-black font-mono mt-1">
                  ₩{verdict.amount.toLocaleString()}
                </p>
              </div>

              <div className="space-y-2">
                <span
                  className={`inline-block text-xs font-bold px-2.5 py-1 rounded ${
                    isGuilty
                      ? "bg-[#D92D20] text-white"
                      : "bg-emerald-700 text-white"
                  }`}
                >
                  {verdict.severityGrade}
                </span>
                <h3 className="text-3xl font-black tracking-tight leading-tight">
                  {verdict.crimeTitle}
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div className="bg-white border border-black/15 rounded-xl p-4">
                  <p className="text-xs text-neutral-500">선고 형량</p>
                  <p className="text-lg font-black font-mono mt-1">
                    {verdict.laborHoursText}
                  </p>
                </div>
                <div className="bg-white border border-black/15 rounded-xl p-4">
                  <p className="text-xs text-neutral-500">국밥 환산</p>
                  <p className="text-lg font-black font-mono mt-1">
                    국밥 {verdict.gukbapCount}그릇
                  </p>
                </div>
              </div>

              <div className="bg-white border-l-4 border-[#111111] pl-4 pr-3 py-3.5">
                <p className="text-[11px] font-mono font-bold text-neutral-400 uppercase mb-1.5">
                  판결 요지 · RULING
                </p>
                <p className="text-[15px] leading-relaxed font-semibold text-neutral-800">
                  {verdict.judgeComment}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-[#F7F6F2]/60 font-mono text-xs pt-2 border-t border-white/15">
              <span>과소비 대법원 제1형사부</span>
              <span>SPENDING-COURT.APP</span>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}