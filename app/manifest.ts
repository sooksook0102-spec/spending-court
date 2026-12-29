import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "과소비 대법원 — AI 영수증 유죄 판결기",
    short_name: "과소비 대법원",
    description:
      "결제 내역을 올리면 대법관이 유죄 판결, 시급 노역형, 국밥 지수를 선고합니다.",
    start_url: "/",
    display: "standalone",
    background_color: "#F7F6F2",
    theme_color: "#F7F6F2",
    orientation: "portrait",
  };
}