export const clerkAuthAppearance = {
  variables: {
    colorPrimary: "#f58a07",
    colorText: "#14110c",
    colorTextSecondary: "#55546a",
    borderRadius: "0.75rem",
    fontSize: "1rem",
  },
  elements: {
    rootBox: "w-full",
    cardBox: "w-full",
    card:
      "w-full rounded-[32px] sm:rounded-[44px] border-0 bg-white px-5 pb-7 pt-9 sm:px-11 sm:pb-10 sm:pt-14 gap-6 sm:gap-8 shadow-[0_30px_80px_-30px_rgba(180,110,20,0.22)]",
    header: "gap-1.5 text-center",
    headerTitle: "text-[1.9rem] sm:text-[2.6rem] leading-tight font-extrabold tracking-tight text-[#14110c] text-center",
    headerSubtitle: "text-[1rem] sm:text-[1.2rem] leading-snug text-[#55546a] text-center",
    main: "gap-5 sm:gap-6",
    socialButtons: "gap-3 sm:gap-5",
    socialButtonsBlockButton:
      "h-[52px] sm:h-[64px] rounded-[18px] sm:rounded-[22px] border-2 border-[#e9e6ef] bg-white text-[1rem] sm:text-[1.1rem] hover:bg-[#fff4de] transition",
    dividerText: "text-[0.95rem] text-[#55546a]",
    dividerLine: "bg-[#e3dfe8]",
    formFieldRow: "gap-2",
    formFieldLabel: "text-[0.95rem] font-semibold text-[#3d3c52]",
    formFieldInput:
      "h-[52px] sm:h-[64px] rounded-[18px] sm:rounded-[22px] border-2 border-[#e9e6ef] bg-[#fdfcfd] px-4 text-[1rem] sm:text-[1.1rem] focus:border-[#f58a07] focus:bg-white focus:ring-4 focus:ring-[#f58a07]/15",
    formButtonPrimary:
      "h-[52px] sm:h-[64px] rounded-[18px] sm:rounded-[22px] text-[1.05rem] sm:text-[1.2rem] font-semibold text-white shadow-none",
    footerActionText: "text-[1rem] sm:text-[1.1rem] text-[#3d3c52]",
    footerActionLink: "text-[#f58a07] font-semibold hover:text-[#d97706]",
    footer: "bg-transparent",
    identityPreviewEditButton: "text-[#f58a07]",
  },
  layout: {
    socialButtonsPlacement: "bottom",
  },
};