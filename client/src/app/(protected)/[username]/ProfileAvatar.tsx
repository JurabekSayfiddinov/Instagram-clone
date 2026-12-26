import Image from "next/image"
import { UserRound } from "lucide-react"

interface ProfileAvatarProps {
  avatarUrl: string | null
  hasActiveStory?: boolean
}

export default function ProfileAvatar({ avatarUrl, hasActiveStory = false }: ProfileAvatarProps) {
  return (
    <div className="relative aspect-square w-full rounded-full">
      {hasActiveStory && (
        <>
          <span className="sr-only">Есть активная история</span>
          <span
            aria-hidden="true"
            className="absolute -inset-[5px] rounded-full bg-[linear-gradient(35deg,#ffce56_8%,#ff7a20_33%,#e90065_63%,#b600cc_88%)] md:-inset-[6px]"
          />
        </>
      )}
      <div className={`relative size-full overflow-hidden rounded-full bg-[#262626] md:bg-[#262626] ${hasActiveStory ? "ring-[3px] ring-[#0c1014] md:ring-[#0c1014]" : ""}`}>
        {avatarUrl ? (
          <Image src={avatarUrl} alt="" width={150} height={150} unoptimized className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center text-[#a8a8a8]">
            <UserRound size={40} aria-hidden="true" />
          </span>
        )}
      </div>
    </div>
  )
}
