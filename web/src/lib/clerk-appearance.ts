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
      "w-full rounded-[26px] sm:rounded-[36px] lg:rounded-[44px] border-0 bg-white px-[18px] pb-[18px] pt-5 sm:px-9 sm:pb-9 sm:pt-10 lg:px-12 lg:pb-12 lg:pt-14 gap-3.5 sm:gap-6 lg:gap-8 shadow-[0_14px_40px_-16px_rgba(180,110,20,0.25)]",
    header: "gap-[3px] sm:gap-1.5 text-center",
    headerTitle: "text-[1.3rem] sm:text-[2.1rem] lg:text-[2.6rem] leading-tight font-extrabold tracking-tight text-[#14110c] text-center",
    headerSubtitle: "text-[0.8rem] sm:text-[1.05rem] lg:text-[1.2rem] leading-snug text-[#55546a] text-center",
    main: "gap-3.5 sm:gap-5 lg:gap-6",
    socialButtons: "gap-3 sm:gap-4",
    socialButtonsBlockButton:
      "h-11 sm:h-14 lg:h-16 rounded-[14px] sm:rounded-[18px] lg:rounded-[22px] border-2 border-[#e9e6ef] bg-white text-[0.85rem] sm:text-[1rem] lg:text-[1.1rem] hover:bg-[#fff4de] transition",
    dividerText: "text-[0.78rem] sm:text-[0.95rem] lg:text-[1.05rem] text-[#55546a]",
    dividerLine: "bg-[#e3dfe8]",
    formFieldRow: "gap-[5px] sm:gap-2",
    formFieldLabel: "text-[0.78rem] sm:text-[0.92rem] lg:text-[1.05rem] font-semibold text-[#3d3c52]",
    formFieldInput:
      "h-11 sm:h-14 lg:h-16 rounded-[14px] sm:rounded-[18px] lg:rounded-[22px] border-2 border-[#e9e6ef] bg-[#fdfcfd] px-3.5 sm:px-4 text-[0.9rem] sm:text-[1rem] lg:text-[1.1rem] focus:border-[#f58a07] focus:bg-white focus:ring-4 focus:ring-[#f58a07]/15",
    formButtonPrimary:
      "h-[46px] sm:h-14 lg:h-16 rounded-[14px] sm:rounded-[18px] lg:rounded-[22px] text-[0.95rem] sm:text-[1.08rem] lg:text-[1.2rem] font-semibold text-white shadow-none",
    footerActionText: "text-[0.85rem] sm:text-[1rem] lg:text-[1.1rem] text-[#3d3c52]",
    footerActionLink: "text-[#f58a07] font-semibold hover:text-[#d97706]",
    footer: "bg-transparent",
    identityPreviewEditButton: "text-[#f58a07]",
  },
  layout: {
    socialButtonsPlacement: "bottom",
  },
};

/** Sign-in matches the mobile app: no big title, just the welcome line. */
export const clerkSignInAppearance = {
  ...clerkAuthAppearance,
  elements: { ...clerkAuthAppearance.elements, headerTitle: "hidden" },
};
