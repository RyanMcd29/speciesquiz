import type { ReactNode } from "react";

type AppShellProps = {
  hero?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  mode?: "default" | "immersive";
  // When `mode="immersive"`, the sidebar can be hidden on mobile to keep the main
  // question/answer content in view. The screens can opt into showing it.
  hideAsideOnMobile?: boolean;
  showAsideOnMobile?: boolean;
};

export function AppShell({
  hero,
  aside,
  children,
  mode = "default",
  hideAsideOnMobile,
  showAsideOnMobile,
}: AppShellProps) {
  const isImmersive = mode === "immersive";
  const shouldHideAsideOnMobile = hideAsideOnMobile ?? isImmersive;
  const mobileAsideVisible = Boolean(showAsideOnMobile);

  return (
    <div
      className={`relative ${
        isImmersive ? "h-[100dvh]" : "min-h-screen"
      } overflow-x-hidden ${
        isImmersive ? "overflow-y-auto lg:overflow-hidden" : "overflow-y-auto"
      } bg-gradient-to-b from-slate-950/90 via-slate-950 to-slate-950 text-slate-100`}
    >
      <div className={`pointer-events-none absolute inset-0 ${isImmersive ? "blur-2xl" : "blur-3xl"}`}>
        <div
          className={`absolute -top-10 left-1/2 -translate-x-1/2 rounded-full bg-sky-400/30 ${isImmersive ? "h-40 w-40 blur-2xl" : "h-52 w-52 blur-3xl"}`}
        />
        <div
          className={`absolute bottom-0 right-8 rounded-full bg-pink-500/20 ${isImmersive ? "h-56 w-56 blur-2xl" : "h-72 w-72 blur-3xl"}`}
        />
      </div>
      <div
        className={`relative mx-auto flex ${
          isImmersive
            ? "h-[100dvh] max-w-7xl flex-col gap-4 px-4 py-4"
            : "min-h-screen max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-10 lg:px-10"
        }`}
      >
        {hero && !isImmersive && (
          <section className="rounded-[32px] border border-white/10 bg-slate-900/60 p-8 shadow-[0_40px_120px] shadow-slate-900/80 backdrop-blur-xl">
            {hero}
          </section>
        )}
        <div
          className={`grid ${
            isImmersive
              ? "items-stretch gap-4 lg:h-full lg:min-h-0 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.65fr)]"
              : "items-start gap-4 sm:gap-6 lg:grid-cols-[1.25fr_0.75fr]"
          }`}
        >
          <div
            className={`${isImmersive ? "flex min-h-0 flex-col gap-4" : "space-y-4 sm:space-y-6"}`}
          >
            {children}
          </div>
          {aside && (
            <aside
              className={`rounded-[32px] border border-white/10 bg-slate-900/50 ${
                isImmersive
                  ? `${
                      shouldHideAsideOnMobile && !mobileAsideVisible ? "hidden" : "block"
                    } lg:block min-h-0 flex-shrink-0 p-4 shadow-[0_8px_28px] shadow-slate-950/30 backdrop-blur-md max-h-[44vh] overflow-y-auto lg:max-h-none lg:overflow-y-auto`
                  : "p-4 sm:p-6 shadow-[0_15px_60px] shadow-slate-950/40 backdrop-blur-xl"
              }`}
            >
              <div
                className={`${
                  isImmersive
                    ? "min-h-0 overflow-y-auto lg:h-full lg:overflow-y-auto"
                    : ""
                }`}
              >
                {aside}
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
