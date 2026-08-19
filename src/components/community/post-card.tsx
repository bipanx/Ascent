"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DynamicIcon } from "@/components/dynamic-icon";
import { POST_TYPE_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import {
  useComments,
  useCreateComment,
  useDeletePost,
  useReportContent,
  useToggleSupport,
  type Post,
} from "@/hooks/use-community";

function timeAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function PostCard({ post, currentUserId }: { post: Post; currentUserId?: string }) {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const toggleSupport = useToggleSupport();
  const deletePost = useDeletePost();
  const report = useReportContent();
  const { data: commentsData, isLoading: commentsLoading } = useComments(post.id, commentsOpen);
  const createComment = useCreateComment(post.id);
  const typeMeta = POST_TYPE_LABELS[post.type] ?? { label: post.type, icon: "MessageCircle" };
  const isOwner = currentUserId === post.author.id;

  async function handleSupport() {
    try {
      await toggleSupport.mutateAsync(post.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleComment() {
    if (!draft.trim()) return;
    try {
      await createComment.mutateAsync(draft.trim());
      setDraft("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleReport() {
    try {
      await report.mutateAsync({ targetType: "POST", postId: post.id, reason: "Reported from community feed" });
      toast.success("Thanks — our team will review this.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleDelete() {
    try {
      await deletePost.mutateAsync(post.id);
      toast.success("Post deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start gap-3">
        <Link href={`/profile/${post.author.username}`}>
          <Avatar className="h-9 w-9">
            <AvatarImage src={post.author.avatarUrl ?? undefined} />
            <AvatarFallback>{post.author.displayName.slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link href={`/profile/${post.author.username}`} className="text-sm font-semibold hover:underline">
              {post.author.displayName}
            </Link>
            <span className="text-xs text-muted-foreground">Lvl {post.author.level}</span>
            <span className="text-xs text-muted-foreground">· {timeAgo(post.createdAt)}</span>
          </div>
          <Badge variant="secondary" className="mt-1.5 gap-1 text-[11px]">
            <DynamicIcon name={typeMeta.icon} className="h-3 w-3" />
            {typeMeta.label}
          </Badge>
          <p className="mt-2 whitespace-pre-wrap text-sm">{post.content}</p>

          <div className="mt-3 flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className={cn("gap-1.5", post.supportedByMe && "text-primary")}
              onClick={handleSupport}
              disabled={toggleSupport.isPending}
            >
              <DynamicIcon name="HeartHandshake" className="h-4 w-4" />
              {post.supportCount > 0 ? `${post.supportCount} supported` : "Support"}
            </Button>
            <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => setCommentsOpen((v) => !v)}>
              <DynamicIcon name="MessageCircle" className="h-4 w-4" />
              {post.commentCount > 0 ? post.commentCount : "Comment"}
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger className="ml-auto flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
                <DynamicIcon name="MoreHorizontal" className="h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {isOwner ? (
                  <DropdownMenuItem variant="destructive" onClick={handleDelete}>
                    <DynamicIcon name="Trash2" className="h-4 w-4" /> Delete
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onClick={handleReport}>
                    <DynamicIcon name="Flag" className="h-4 w-4" /> Report
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {commentsOpen && (
            <div className="mt-3 space-y-2.5 border-t border-border pt-3">
              {commentsLoading && <p className="text-xs text-muted-foreground">Loading comments...</p>}
              {commentsData?.comments.map((c) => (
                <div key={c.id} className="flex gap-2">
                  <Avatar className="h-6 w-6">
                    <AvatarImage src={c.author.avatarUrl ?? undefined} />
                    <AvatarFallback className="text-[10px]">{c.author.displayName.slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 rounded-lg bg-muted/50 px-3 py-1.5">
                    <p className="text-xs font-semibold">{c.author.displayName}</p>
                    <p className="text-sm">{c.content}</p>
                  </div>
                </div>
              ))}
              <div className="flex gap-2 pt-1">
                <Textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Offer encouragement..."
                  rows={1}
                  className="min-h-9 resize-none"
                />
                <Button size="sm" onClick={handleComment} disabled={createComment.isPending || !draft.trim()}>
                  Send
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
