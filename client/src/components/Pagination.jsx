export default function Pagination({ page, total, limit, disabled, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <nav aria-label="Pagination">
      <button
        type="button"
        disabled={disabled || page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        Previous
      </button>
      <span>
        {' '}Page {page} of {totalPages} ({total} books){' '}
      </span>
      <button
        type="button"
        disabled={disabled || page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}