import { useData } from "vike-react/useData";
import type { Data } from "./+data.js";

export default function Page() {
  const { books, error } = useData<Data>();
  return (
    <>
      <h1>Recent Books</h1>
      {error && (
        <div
          style={{
            color: "red",
            padding: "1rem",
            background: "#fee",
            border: "1px solid #fcc",
          }}
        >
          <strong>Error:</strong> {error}
          <br />
          <small>Check the server console for more details.</small>
        </div>
      )}
      {!error && books.length === 0 && (
        <p>
          No books found. Please check your server connection and credentials.
        </p>
      )}
      {books.length > 0 && (
        <ol>
          {books.map(({ id, title, author, publishedYear }) => (
            <li key={id}>
              <strong>{title}</strong>
              {author && ` by ${author}`}
              {publishedYear && ` (${publishedYear})`}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
