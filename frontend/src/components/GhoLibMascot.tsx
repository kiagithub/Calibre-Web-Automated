export function GhoLibMascot({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <img
      src="/app/gholib-logo.svg"
      alt="GhoLib"
      className={`${className} shrink-0 select-none drop-shadow-sm`}
      draggable={false}
    />
  );
}
