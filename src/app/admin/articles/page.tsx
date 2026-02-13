import Link from "next/link";
import { db } from "@/lib/db";
import { FileText, Plus, Eye, Edit, Trash2 } from "lucide-react";
import ArticleActions from "./article-actions";

interface SearchParams {
  status?: string;
  page?: string;
}

async function getArticles(searchParams: SearchParams) {
  const page = parseInt(searchParams.page || "1");
  const limit = 20;
  const skip = (page - 1) * limit;

  const where: any = {};
  if (searchParams.status) {
    where.status = searchParams.status;
  }

  const [articles, total] = await Promise.all([
    db.article.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
    }),
    db.article.count({ where }),
  ]);

  const stats = await db.article.groupBy({
    by: ["status"],
    _count: { status: true },
  });

  return {
    articles,
    total,
    page,
    totalPages: Math.ceil(total / limit),
    stats: stats.reduce(
      (acc, s) => ({ ...acc, [s.status]: s._count.status }),
      {} as Record<string, number>
    ),
  };
}

export default async function AdminArticlesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const { articles, total, page, totalPages, stats } = await getArticles(params);

  const formatDate = (date: Date | null) => {
    if (!date) return "Not published";
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
    }).format(new Date(date));
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Articles</h1>
          <p className="text-gray-500 mt-1">
            Create and manage blog articles for SEO
          </p>
        </div>
        <Link
          href="/admin/articles/new"
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          <Plus className="h-5 w-5" />
          New Article
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white p-4 rounded-lg shadow-sm">
          <p className="text-sm text-gray-500">Total Articles</p>
          <p className="text-2xl font-bold text-gray-900">{total}</p>
        </div>
        <div className="bg-white p-4 rounded-lg shadow-sm">
          <p className="text-sm text-gray-500">Published</p>
          <p className="text-2xl font-bold text-green-600">
            {stats.PUBLISHED || 0}
          </p>
        </div>
        <div className="bg-white p-4 rounded-lg shadow-sm">
          <p className="text-sm text-gray-500">Drafts</p>
          <p className="text-2xl font-bold text-yellow-600">{stats.DRAFT || 0}</p>
        </div>
      </div>

      {/* Status Filter */}
      <div className="flex gap-2 mb-6">
        <Link
          href="/admin/articles"
          className={`px-4 py-2 rounded-full text-sm font-medium ${
            !params.status
              ? "bg-blue-600 text-white"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          All
        </Link>
        <Link
          href="/admin/articles?status=PUBLISHED"
          className={`px-4 py-2 rounded-full text-sm font-medium ${
            params.status === "PUBLISHED"
              ? "bg-green-600 text-white"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          Published
        </Link>
        <Link
          href="/admin/articles?status=DRAFT"
          className={`px-4 py-2 rounded-full text-sm font-medium ${
            params.status === "DRAFT"
              ? "bg-yellow-600 text-white"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          Drafts
        </Link>
      </div>

      {/* Articles Grid */}
      {articles.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-12 text-center">
          <FileText className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            No articles yet
          </h3>
          <p className="text-gray-500 mb-4">
            Create your first article to boost SEO.
          </p>
          <Link
            href="/admin/articles/new"
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            <Plus className="h-5 w-5" />
            Create Article
          </Link>
        </div>
      ) : (
        <div className="grid gap-4">
          {articles.map((article) => (
            <div
              key={article.id}
              className="bg-white rounded-lg shadow-sm p-6 flex gap-6"
            >
              {/* Featured Image */}
              <div className="w-32 h-24 bg-gray-100 rounded flex-shrink-0">
                {article.featuredImage && (
                  <img
                    src={article.featuredImage}
                    alt={article.title}
                    className="w-full h-full object-cover rounded"
                  />
                )}
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-semibold text-gray-900 line-clamp-1">
                      {article.title}
                    </h3>
                    <p className="text-sm text-gray-500 line-clamp-2 mt-1">
                      {article.excerpt || article.content.slice(0, 150)}...
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-medium flex-shrink-0 ${
                      article.status === "PUBLISHED"
                        ? "bg-green-100 text-green-800"
                        : "bg-yellow-100 text-yellow-800"
                    }`}
                  >
                    {article.status}
                  </span>
                </div>

                <div className="flex items-center justify-between mt-4">
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    <span>{formatDate(article.publishedAt)}</span>
                    {article.category && (
                      <>
                        <span>•</span>
                        <span className="text-blue-600">{article.category}</span>
                      </>
                    )}
                  </div>
                  <ArticleActions
                    articleId={article.id}
                    slug={article.slug}
                    status={article.status}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between">
          <p className="text-sm text-gray-500">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={`/admin/articles?page=${page - 1}${params.status ? `&status=${params.status}` : ""}`}
                className="px-3 py-1 border rounded text-sm hover:bg-gray-50"
              >
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={`/admin/articles?page=${page + 1}${params.status ? `&status=${params.status}` : ""}`}
                className="px-3 py-1 border rounded text-sm hover:bg-gray-50"
              >
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
