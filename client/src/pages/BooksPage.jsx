import { useCallback, useEffect, useState } from 'react';
import {
  createBookApi,
  deleteBookApi,
  fetchBooks,
  fetchStats,
  patchBookApi,
  replaceBookApi,
} from '../api/books';
import StatsPanel from '../components/StatsPanel';
import { createAuthorApi, deleteAuthorApi, fetchAuthors, updateAuthorApi } from '../api/authors';
import AuthorManager from '../components/AuthorManager';
import BookFilters from '../components/BookFilters';
import BookForm from '../components/BookForm';
import Pagination from '../components/Pagination';
import BookList from '../components/BookList';
import { useAuth } from '../useAuth.js';


const PAGE_SIZE = 10;
export default function BooksPage() {
  const { user, logout } = useAuth();
  const [books, setBooks] = useState([]);
  const [stats, setStats] = useState(null);
  const [authors, setAuthors] = useState([]);
  const [submittingAuthor, setSubmittingAuthor] = useState(false);
  const [busyAuthorId, setBusyAuthorId] = useState(null);
  const [authorError, setAuthorError] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [genreFilter, setGenreFilter] = useState('');
  const [readFilter, setReadFilter] = useState('');
  const [sortField, setSortField] = useState('');
  const [sortOrder, setSortOrder] = useState('asc');
  const [authorFilter, setAuthorFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);



  const [loadingBooks, setLoadingBooks] = useState(true);
  const [loadingStats, setLoadingStats] = useState(true);
  const [booksError, setBooksError] = useState('');
  const [actionError, setActionError] = useState(null);

  const [bookToEdit, setBookToEdit] = useState(null);
  const [submittingForm, setSubmittingForm] = useState(false);
  const [busyBookId, setBusyBookId] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  const loadStats = useCallback(async (signal) => {
    setLoadingStats(true);
    try {
      const data = await fetchStats(signal);
      if (!signal?.aborted) {
        setStats(data);
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (!signal?.aborted) {
        setActionError((prev) => prev || err);
      }
    } finally {
      if (!signal?.aborted) {
        setLoadingStats(false);
      }
    }
  }, []);

  const loadAuthors = useCallback(async (signal) => {
    try {
      const list = await fetchAuthors(signal);
      if (!signal?.aborted) {
        setAuthors(Array.isArray(list) ? list : []);
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (!signal?.aborted) {
        setActionError((prev) => prev || err);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadAuthors(controller.signal);
    return () => controller.abort();
  }, [loadAuthors]);
  
  useEffect(() => {
    const controller = new AbortController();

    async function loadBooksAndStats() {
      setLoadingBooks(true);
      setBooksError('');

      const query = {
      q: searchQuery.trim() || undefined,
      genre: genreFilter || undefined,
      author: authorFilter || undefined,
      read: readFilter || undefined,
      sort: sortField,
      order: sortOrder,
      page,
      limit: PAGE_SIZE,
    };

    try {
      const result = await fetchBooks(query, controller.signal);
      if (!controller.signal.aborted) {
        setBooks(Array.isArray(result.data) ? result.data : []);
        setTotal(Number(result.headers.get('X-Total-Count')) || 0);
      
    
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (!controller.signal.aborted) {
          setBooksError(err.message);
          setBooks([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingBooks(false);
        }
      }

      await loadStats(controller.signal);
    }

    loadBooksAndStats();

    return () => {
      controller.abort();
    };
  }, [searchQuery, genreFilter, readFilter, authorFilter, sortField, sortOrder, page, reloadTick, loadStats]);

  function handleResetFilters() {
    setSearchQuery('');
    setGenreFilter('');
    setReadFilter('');
    setSortField('');
    setSortOrder('asc');
    setAuthorFilter('');
    setPage(1);
  }
  function withPageReset(setter) {
    return (value) => {
      setter(value);
      setPage(1);
    };

  }

  async function handleFormSubmit(formPayload) {
    setSubmittingForm(true);
    setActionError(null);

    try {
      if (bookToEdit) {
        const updatedBook = await replaceBookApi(bookToEdit.id, formPayload);
        setBooks((prev) =>
          prev.map((item) => (item.id === updatedBook.id ? updatedBook : item))
        );
        setBookToEdit(null);
      } else {
        const createdBook = await createBookApi(formPayload);
        setBooks((prev) => [...prev, createdBook]);
      }

      setReloadTick((prev) => prev + 1);
    } catch (err) {
      setActionError(err);
    } finally {
      setSubmittingForm(false);
    }
  }

  async function handleToggleRead(book, nextRead) {
    setBusyBookId(book.id);
    setActionError(null);

    const patchPayload = nextRead
      ? { read: true }
      : { read: false, rating: null };

    try {
      const updatedBook = await patchBookApi(book.id, patchPayload);
      setBooks((prev) =>
        prev.map((item) => (item.id === updatedBook.id ? updatedBook : item))
      );
      setReloadTick((prev) => prev + 1);
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyBookId(null);
    }
  }

  async function handleChangeRating(book, nextRating) {
    setBusyBookId(book.id);
    setActionError(null);

    try {
      const updatedBook = await patchBookApi(book.id, { rating: nextRating });
      setBooks((prev) =>
        prev.map((item) => (item.id === updatedBook.id ? updatedBook : item))
      );
      setReloadTick((prev) => prev + 1);
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyBookId(null);
    }
  }

  async function handleDeleteBook(bookId) {
    setBusyBookId(bookId);
    setActionError(null);

    try {
      await deleteBookApi(bookId);
      setBooks((prev) => prev.filter((item) => item.id !== bookId));
      if (bookToEdit && bookToEdit.id === bookId) {
        setBookToEdit(null);
      }
            if (books.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        setReloadTick((prev) => prev + 1);
      }
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyBookId(null);
    }
  }
    async function handleAddAuthor(payload) {
    setSubmittingAuthor(true);
    setAuthorError(null);

    try {
      await createAuthorApi(payload);
      await loadAuthors();
      return true;
    } catch (err) {
      setAuthorError(err);
      return false;
    } finally {
      setSubmittingAuthor(false);
    }
  }

  async function handleUpdateAuthor(authorId, payload) {
    setBusyAuthorId(authorId);
    setAuthorError(null);

    try {
      await updateAuthorApi(authorId, payload);
      await loadAuthors();
      // The book list shows author names, so load it again too.
      setReloadTick((prev) => prev + 1);
      return true;
    } catch (err) {
      setAuthorError(err);
      return false;
    } finally {
      setBusyAuthorId(null);
    }
  }

  async function handleDeleteAuthor(authorId) {
    setBusyAuthorId(authorId);
    setAuthorError(null);

    try {
      await deleteAuthorApi(authorId);
      if (authorFilter === authorId) setAuthorFilter('');
      await loadAuthors();
    } catch (err) {
      setAuthorError(err);
    } finally {
      setBusyAuthorId(null);
    }
  }
  return (
    <main>
      <h1>Reading List</h1>

      <header aria-label="Current user">
        <p>
          Logged in as <strong>{user.email}</strong> (role: {user.role}){' '}
          <button type="button" onClick={logout}>
            Log out
          </button>
        </p>
      </header>

      {actionError && (
        <div role="alert">
          <strong>Error:</strong> {actionError.message} {actionError.details?.length > 0 && ( <ul> {actionError.details.map((d, i) => ( <li key={`${i}-${d}`}>{d}</li> ))} </ul> )}
        </div>
      )}

      <StatsPanel stats={stats} loading={loadingStats} />

      <hr />

      <BookFilters
        searchQuery={searchQuery}
        genreFilter={genreFilter}
        readFilter={readFilter}
        sortField={sortField}
        sortOrder={sortOrder}
        onSearchChange={withPageReset(setSearchQuery)}
        onGenreChange={withPageReset(setGenreFilter)}
        onReadChange={withPageReset(setReadFilter)}
        onSortFieldChange={withPageReset(setSortField)}
        onSortOrderChange={withPageReset(setSortOrder)}
        onResetFilters={handleResetFilters}
      />
        <div>
          <label htmlFor="author-filter">Author: </label>
          <select
            id="author-filter"
            value={authorFilter}
            onChange={(e) => {
              setAuthorFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All authors</option>
            {authors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
      <hr />
              <AuthorManager
          authors={authors}
          submitting={submittingAuthor}
          busyAuthorId={busyAuthorId}
          error={authorError}
          canManage={user.role === 'admin'}
          onAddAuthor={handleAddAuthor}
          onUpdateAuthor={handleUpdateAuthor}
          onDeleteAuthor={handleDeleteAuthor}
        />

        <hr />
      <BookForm
        key={bookToEdit ? bookToEdit.id : 'new'}
        authors={authors}
        bookToEdit={bookToEdit}
        submitting={submittingForm}
        onSubmitBook={handleFormSubmit}
        onCancelEdit={() => setBookToEdit(null)}
      />

      <hr />

      <BookList
        books={books}
        loading={loadingBooks}
        error={booksError}
        busyBookId={busyBookId}
        onStartEdit={(book) => {
          setActionError(null);
          setBookToEdit(book);
        }}
        onToggleRead={handleToggleRead}
        onChangeRating={handleChangeRating}
        onDeleteBook={handleDeleteBook}
      />
              <Pagination
          page={page}
          total={total}
          limit={PAGE_SIZE}
          disabled={loadingBooks}
          onPageChange={setPage}
        />
    </main>
  );
}


