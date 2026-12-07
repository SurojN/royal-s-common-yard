export default function PreviewLoading() {
  return (
    <main aria-busy="true" className="public-page">
      <div className="preview-ribbon">Loading private preview…</div>
      <article className="article-page">
        <p className="eyebrow">Preview</p>
        <h1>Loading post…</h1>
      </article>
    </main>
  );
}
