import Image from "next/image";
import type { Author } from "@/types/post";

type Props = {
  author: Author;
};

export default function Avatar({ author }: Props) {
  if (author.avatarUrl) {
    return (
      <Image
        src={author.avatarUrl}
        alt=""
        width={40}
        height={40}
        unoptimized
        className="size-10 shrink-0 rounded-full object-cover"
      />
    );
  }

  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-violet-600 font-semibold text-white uppercase">
      {author.username[0]}
    </span>
  );
}
