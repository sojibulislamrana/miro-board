import Image from "next/image";

export const EmptyFavorites = () => {
  return (
    <div className=" h-full flex flex-col justify-center items-center">
      <Image
        src="/empty-favorites.svg"
        height={140}
        width={140}
        alt="empty-favorites"
      />
      <h2 className="text-2xl font-semibold mt-6">No favorites found!</h2>
      <p className="text-muted-foreground text-sm mt-2">
        Try making a board a favorite
      </p>
    </div>
  );
};
