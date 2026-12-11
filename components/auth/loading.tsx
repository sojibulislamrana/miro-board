import Image from "next/image";

export const Loading = () => {
  return (
    <div
      className="min-h-screen w-full flex flex-col justify-center items-center"
      role="status"
      aria-label="Loading"
    >
      <Image
        src="/logo.svg"
        alt="Miro logo"
        width={120}
        height={77}
        priority
        className="animate-pulse duration-700 ease-in-out"
      />
    </div>
  );
};
