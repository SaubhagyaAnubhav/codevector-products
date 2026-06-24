import { useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

const categories = [
  "all",
  "electronics",
  "fashion",
  "books",
  "home",
  "sports",
  "beauty",
  "toys",
  "grocery",
];

export default function App() {
  const [products, setProducts] = useState([]);
  const [category, setCategory] = useState("all");
  const [limit, setLimit] = useState(20);

  const [nextCursor, setNextCursor] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [hasMore, setHasMore] = useState(false);

  const [page, setPage] = useState(1);
  const [pageCache, setPageCache] = useState([]);
  const [cursorHistory, setCursorHistory] = useState([null]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function fetchProducts({
    selectedCategory = category,
    selectedLimit = limit,
    cursor = null,
    selectedSnapshot = snapshot,
    pageNumber = 1,
    isNewSession = false,
  } = {}) {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();

      params.set("limit", selectedLimit);

      if (selectedCategory !== "all") {
        params.set("category", selectedCategory);
      }

      if (cursor) {
        params.set("cursor", cursor);
      }

      if (selectedSnapshot && !isNewSession) {
        params.set("snapshot", selectedSnapshot);
      }

      const response = await fetch(`${API_BASE_URL}/api/products?${params.toString()}`);

      if (!response.ok) {
        throw new Error("Failed to fetch products");
      }

      const result = await response.json();

      setProducts(result.data || []);
      setNextCursor(result.pagination?.nextCursor || null);
      setSnapshot(result.pagination?.snapshot || null);
      setHasMore(Boolean(result.pagination?.hasMore));
      setPage(pageNumber);

      setPageCache((prev) => {
        const updated = [...prev];
        updated[pageNumber - 1] = {
          products: result.data || [],
          nextCursor: result.pagination?.nextCursor || null,
          snapshot: result.pagination?.snapshot || null,
          hasMore: Boolean(result.pagination?.hasMore),
        };
        return updated;
      });
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    startNewSession();
  }, []);

  function startNewSession() {
    setSnapshot(null);
    setNextCursor(null);
    setPage(1);
    setPageCache([]);
    setCursorHistory([null]);

    fetchProducts({
      cursor: null,
      selectedSnapshot: null,
      pageNumber: 1,
      isNewSession: true,
    });
  }

  function handleCategoryChange(event) {
    const newCategory = event.target.value;

    setCategory(newCategory);
    setSnapshot(null);
    setNextCursor(null);
    setPage(1);
    setPageCache([]);
    setCursorHistory([null]);

    fetchProducts({
      selectedCategory: newCategory,
      cursor: null,
      selectedSnapshot: null,
      pageNumber: 1,
      isNewSession: true,
    });
  }

  function handleLimitChange(event) {
    const newLimit = Number(event.target.value);

    setLimit(newLimit);
    setSnapshot(null);
    setNextCursor(null);
    setPage(1);
    setPageCache([]);
    setCursorHistory([null]);

    fetchProducts({
      selectedLimit: newLimit,
      cursor: null,
      selectedSnapshot: null,
      pageNumber: 1,
      isNewSession: true,
    });
  }

  function handleNextPage() {
    if (!nextCursor || !hasMore) return;

    const nextPageNumber = page + 1;

    setCursorHistory((prev) => {
      const updated = [...prev];
      updated[nextPageNumber - 1] = nextCursor;
      return updated;
    });

    fetchProducts({
      cursor: nextCursor,
      selectedSnapshot: snapshot,
      pageNumber: nextPageNumber,
    });
  }

  function handlePreviousPage() {
    if (page <= 1) return;

    const previousPageNumber = page - 1;
    const cachedPage = pageCache[previousPageNumber - 1];

    if (cachedPage) {
      setProducts(cachedPage.products);
      setNextCursor(cachedPage.nextCursor);
      setSnapshot(cachedPage.snapshot);
      setHasMore(cachedPage.hasMore);
      setPage(previousPageNumber);
      return;
    }

    fetchProducts({
      cursor: cursorHistory[previousPageNumber - 1],
      selectedSnapshot: snapshot,
      pageNumber: previousPageNumber,
    });
  }

  return (
    <main className="app">
      <section className="hero">
        <div>
          <p className="eyebrow">CodeVector Backend Task</p>
          <h1>Product Browser</h1>
          <p className="subtitle">
            Browse 200,000 products using fast cursor-based pagination with category filtering.
          </p>
        </div>

        <div className="status-card">
          <span>Current Page</span>
          <strong>{page}</strong>
        </div>
      </section>

      <section className="controls">
        <div className="field">
          <label>Category</label>
          <select value={category} onChange={handleCategoryChange}>
            {categories.map((item) => (
              <option key={item} value={item}>
                {item === "all" ? "All Categories" : item}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>Limit</label>
          <select value={limit} onChange={handleLimitChange}>
            <option value={10}>10 products</option>
            <option value={20}>20 products</option>
            <option value={50}>50 products</option>
            <option value={100}>100 products</option>
          </select>
        </div>

        <button className="secondary-btn" onClick={startNewSession}>
          Start New Browse Session
        </button>
      </section>

      <section className="meta">
        <div>
          <span>Snapshot</span>
          <p>{snapshot || "New snapshot will be created on first request"}</p>
        </div>

        <div>
          <span>Pagination</span>
          <p>{hasMore ? "More products available" : "End of results"}</p>
        </div>
      </section>

      {error && <div className="error">{error}</div>}

      <section className="table-card">
        <div className="table-header">
          <h2>Products</h2>
          {loading && <p>Loading...</p>}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Category</th>
                <th>Price</th>
                <th>Created At</th>
                <th>Updated At</th>
              </tr>
            </thead>

            <tbody>
              {!loading &&
                products.map((product) => (
                  <tr key={product.id}>
                    <td>
                    <div className="product-name">
                        <span>{product.name}</span>
                        <small>{product.id}</small>
                      </div>
                    </td>
                    <td>
                      <span className="category-badge">{product.category}</span>
                    </td>
                    <td>₹{Number(product.price).toFixed(2)}</td>
                    <td>{new Date(product.createdAt).toLocaleString()}</td>
                    <td>{new Date(product.updatedAt).toLocaleString()}</td>
                  </tr>
                ))}

              {!loading && products.length === 0 && (
                <tr>
                  <td colSpan="5" className="empty">
                    No products found.
                  </td>
                </tr>
              )}

              {loading && (
                <tr>
                  <td colSpan="5" className="empty">
                    Loading products...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <button onClick={handlePreviousPage} disabled={page === 1 || loading}>
            Previous
          </button>

          <span>Page {page}</span>

          <button onClick={handleNextPage} disabled={!hasMore || loading}>
            Next
          </button>
        </div>
      </section>

      <section className="explanation">
        <h2>How this works</h2>

        <div className="explanation-grid">
          <div>
            <h3>Cursor Pagination</h3>
            <p>
              The frontend sends the last product cursor to the backend instead
              of using slow page offset pagination.
            </p>
          </div>

          <div>
            <h3>Snapshot Browsing</h3>
            <p>
              The first request creates a snapshot time. New products added after
              that time do not disturb the current browsing session.
            </p>
          </div>

          <div>
            <h3>Category Filter</h3>
            <p>
              Category is passed as a query parameter, and the backend uses an
              indexed database query to return filtered results.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}