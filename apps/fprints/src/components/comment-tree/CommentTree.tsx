import { useState } from "react";
import { Link } from "react-router";

import { useDeleteComment, useGetProfileByUserId } from "@/hooks";
import { useBearStore } from "@/store";
import type { CommentNode } from "@/utils";
import { tw } from "@/utils";

import { CommentTextarea } from "../comment-textarea";
import { ProfilePic } from "../profile-pic";
import { Timestamp } from "./subcomponents/timestamp";

interface CommentTreeProps {
  comments: CommentNode[];
}

const Comment = ({ comment }: { comment: CommentNode }) => {
  const [isReplying, setIsReplying] = useState(false);
  const getProfile = useGetProfileByUserId(comment.user_id);
  const user = useBearStore((state) => state.user);
  const deleteComment = useDeleteComment();

  if (comment.is_deleted) {
    return (
      <p className="bg-steel-900 text-steel-400 w-full rounded-lg p-3 text-center">
        A deleted comment
      </p>
    );
  }

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-2.5">
        <Link to={`/user/${comment.user_id}`} target="_blank">
          <ProfilePic
            size="md"
            color={getProfile.data?.color}
            name={getProfile.data?.handle}
          />
        </Link>
        <p className="text-steel-400 flex items-center gap-2.5 text-sm">
          <Link to={`/user/${comment.user_id}`} target="_blank">
            {getProfile.data?.handle ?? "Anonymous"}
          </Link>
          <Timestamp created_at={comment.created_at} />
        </p>
      </div>
      <div className="ml-10 flex flex-col gap-1">
        <p>{comment.content}</p>
        <div
          className={tw(
            "flex gap-3",
            isReplying ? "mt-2 w-full flex-col" : "items-center"
          )}
        >
          {isReplying ? (
            <CommentTextarea
              initialIsExpanded
              blueprintId={comment.blueprint_id}
              parentCommentId={comment.id}
              onCancel={() => {
                setIsReplying(false);
              }}
              onSuccess={() => {
                setIsReplying(false);
              }}
            />
          ) : (
            <>
              <button
                className="text-steel-400 hover:text-steel-50 text-sm transition-colors duration-100"
                onClick={() => {
                  setIsReplying(true);
                }}
              >
                Reply
              </button>
              {comment.user_id === user?.id && (
                <button
                  className="text-steel-400 hover:text-steel-50 text-sm transition-colors duration-100"
                  onClick={() => {
                    deleteComment.mutate(comment);
                  }}
                >
                  Delete
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export const CommentTree = ({ comments }: CommentTreeProps) => (
  <div className="text-steel-50 flex flex-col gap-3">
    {comments.map((node) => {
      return (
        <div key={node.id} className="flex flex-col gap-4">
          <Comment comment={node} />
          {node.children.length > 0 && (
            <div className="ml-10">
              <CommentTree comments={node.children} />
            </div>
          )}
        </div>
      );
    })}
  </div>
);
