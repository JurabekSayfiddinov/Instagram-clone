import { Suspense } from "react";
import PostDetails from "@/components/posts/PostDetails";

export default function PostPage() {
  return (
    <Suspense fallback={<p className="p-4 text-center">Loading...</p>}>
      <PostDetails />
    </Suspense>
  );
}
