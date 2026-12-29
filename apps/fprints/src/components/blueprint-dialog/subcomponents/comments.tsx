import { CommentTextarea, CommentTree } from "@/components";
import { useGetCommentTreeByBlueprintId } from "@/hooks";

export const Comments = ({ blueprintId }: { blueprintId: string }) => {
  const getComments = useGetCommentTreeByBlueprintId(blueprintId);

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h2 className="text-steel-300 font-medium">Comments</h2>
        <CommentTextarea blueprintId={blueprintId} />
      </div>
      {getComments.data && getComments.data.length > 0 ? (
        <CommentTree comments={getComments.data} />
      ) : (
        <p className="bg-steel-900 text-steel-400 w-full rounded-lg px-4 py-6 text-center">
          Drop the first comment!
        </p>
      )}
    </div>
  );
};
