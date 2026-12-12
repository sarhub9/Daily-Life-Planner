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
      "w-full rounded-[28px] sm:rounded-[40px] border-0 bg-white px-5 pb-6 pt-7 sm:px-10 sm:pb-10 sm:pt-10 gap-5 sm:gap-6 shadow-[0_30px_80px_-30px_rgba(180,110,20,0.22)]",
    header: "gap-1.5",
    headerTitle: "text-[1.5rem] sm:text-[1.75rem] font-extrabold tracking-tight text-[#14110c]",
    headerSubtitle: "text-[15px] leading-relaxed text-[#55546a]",
    main: "gap-5",
    socialButtons: "gap-3",
    socialButtonsBlockButton:
      "h-12 border border-[#e8dfd0] bg-white hover:bg-[#fff9f0] transition",
    formFieldRow: "gap-2",
    formFieldLabel: "text-[14px] font-semibold text-[#3d3c52]",
    formFieldInput:
      "h-12 text-[15px] border-[#e8dfd0] focus:border-[#f58a07] focus:ring-2 focus:ring-[#fde8c4]",
    formButtonPrimary:
      "h-12 text-[15px] font-bold bg-[#2a2420] hover:bg-[#1a1510] shadow-none",
    footerActionLink: "text-[#f58a07] font-semibold hover:text-[#d97706]",
    footer: "bg-transparent",
    identityPreviewEditButton: "text-[#f58a07]",
  },
  layout: {
    socialButtonsPlacement: "top",
  },
};