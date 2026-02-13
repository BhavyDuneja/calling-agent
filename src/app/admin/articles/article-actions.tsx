"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, Edit, Trash2, MoreVertical } from "lucide-react";

interface ArticleActionsProps {
  articleId: string;
  slug: string;
  status: string;
}

export default function ArticleActions({
  articleId,
  slug,
  status,
}: ArticleActionsProps) {
  const router = useRouter();
  const [showMenu, setShowMenu] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this article?")) return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/articles/${articleId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        router.refresh();
      }
    } catch (error) {
      console.error("Failed to delete article:", error);
    } finally {
      setDeleting(false);
      setShowMenu(false);
    }
  };

  const togglePublish = async () => {
    try {
      const newStatus = status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
      const res = await fetch(`/api/admin/articles/${articleId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      if (res.ok) {
        router.refresh();
      }
    } catch (error) {
      console.error("Failed to update article:", error);
    }
    setShowMenu(false);
  };

  return (
    <div className="flex items-center gap-2">
      {status === "PUBLISHED" && (
        <a
          href={`/blog/${slug}`}
          target="_blank"
          className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded"
          title="View"
        >
          <Eye className="h-5 w-5" />
        </a>
      )}
      <Link
        href={`/admin/articles/${articleId}/edit`}
        className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded"
        title="Edit"
      >
        <Edit className="h-5 w-5" />
      </Link>

      <div className="relative">
        <button
          onClick={() => setShowMenu(!showMenu)}
          className="p-1.5 text-gray-500 hover:bg-gray-100 rounded"
        >
          <MoreVertical className="h-5 w-5" />
        </button>

        {showMenu && (
          <>
            <div
              className="fixed inset-0 z-10"
              onClick={() => setShowMenu(false)}
            />
            <div className="absolute right-0 mt-1 w-48 bg-white rounded-md shadow-lg border z-20">
              <button
                onClick={togglePublish}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                {status === "PUBLISHED" ? "Unpublish" : "Publish"}
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
