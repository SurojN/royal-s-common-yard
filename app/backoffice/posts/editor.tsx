"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import { savePost } from "./actions";
import { ImageUpload } from "./image-upload";

type EditorPost = { id:string; title:string; slug:string; content:string; excerpt:string|null; featuredImage:string|null; seoTitle:string|null; seoDescription:string|null; status:string; scheduledAt:Date|null; categories:{id:string}[]; tags:{name:string}[] };
const initialState: { error?: string } = {};
export function PostEditor({post,categories}:{post?:EditorPost;categories:{id:string;name:string}[]}) {
  const [state, action, pending] = useActionState(savePost, initialState);
  const [title,setTitle]=useState(post?.title||"");
  const [slug,setSlug]=useState(post?.slug||"");
  const [slugEdited,setSlugEdited]=useState(Boolean(post));
  const [content,setContent]=useState(post?.content||"");
  const [featuredImage,setFeaturedImage]=useState(post?.featuredImage||"");
  const [status,setStatus]=useState(post?.status||"DRAFT");
  const [scheduleInput,setScheduleInput]=useState(post?.scheduledAt?new Date(post.scheduledAt.getTime()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16):"");
  const scheduleIso=scheduleInput?new Date(scheduleInput).toISOString():"";
  const editor=useRef<HTMLDivElement>(null);
  const slugify=(value:string)=>value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  function format(command:string,value?:string){editor.current?.focus();document.execCommand(command,false,value);if(editor.current)setContent(editor.current.innerHTML)}
  function insertLink(){const url=window.prompt("Enter link URL");if(url)format("createLink",url)}
  function insertImage(){const url=window.prompt("Enter image URL");if(url)format("insertImage",url)}
  return <form action={action} className="branding-form post-editor">{post&&<input type="hidden" name="id" value={post.id}/>}<input type="hidden" name="content" value={content}/>
    <div className="post-editor-main">
      <label className="form-field">Title<input name="title" required maxLength={180} value={title} onChange={e=>{setTitle(e.target.value);if(!slugEdited)setSlug(slugify(e.target.value))}}/></label>
      <label className="form-field">URL slug<div className="slug-input"><span>/posts/</span><input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={e=>{setSlug(e.target.value);setSlugEdited(true)}} onBlur={e=>setSlug(slugify(e.target.value))}/></div></label>
      <div className="form-field form-field-wide"><span>Content</span><div className="rich-toolbar" role="toolbar" aria-label="Content formatting"><button type="button" onClick={()=>format("formatBlock","<h2>")}>Heading</button><button type="button" onClick={()=>format("formatBlock","<p>")}>Paragraph</button><button type="button" aria-label="Bold" onClick={()=>format("bold")}><b>B</b></button><button type="button" aria-label="Italic" onClick={()=>format("italic")}><i>I</i></button><button type="button" onClick={()=>format("insertUnorderedList")}>• List</button><button type="button" onClick={()=>format("insertOrderedList")}>1. List</button><button type="button" onClick={()=>format("formatBlock","<blockquote>")}>Quote</button><button type="button" onClick={insertLink}>Link</button><button type="button" onClick={insertImage}>Image URL</button><button type="button" onClick={()=>format("justifyLeft")}>Left</button><button type="button" onClick={()=>format("justifyCenter")}>Center</button><button type="button" onClick={()=>format("justifyRight")}>Right</button></div><div ref={editor} className="rich-editor" contentEditable suppressContentEditableWarning role="textbox" aria-label="Post content" aria-multiline="true" onInput={e=>setContent(e.currentTarget.innerHTML)} dangerouslySetInnerHTML={{__html:post?.content||""}}/></div>
      <label className="form-field form-field-wide">Excerpt<textarea name="excerpt" rows={3} maxLength={5000} defaultValue={post?.excerpt||""}/></label>
      <input type="hidden" name="featuredImage" value={featuredImage}/><div className="form-field-wide"><ImageUpload value={featuredImage} onChange={setFeaturedImage}/></div>
      <label className="form-field">Category<select name="categoryId" defaultValue={post?.categories?.[0]?.id||""}><option value="">Uncategorized</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="form-field">Or add category<input name="newCategory" maxLength={80} placeholder="Create a category"/></label>
      <label className="form-field">Tags (comma separated)<input name="tags" maxLength={1000} defaultValue={post?.tags?.map(t=>t.name).join(", ")||""}/></label>
      <label className="form-field">SEO title<input name="seoTitle" maxLength={180} defaultValue={post?.seoTitle||""}/></label>
      <label className="form-field">SEO description<textarea name="seoDescription" rows={3} maxLength={5000} defaultValue={post?.seoDescription||""}/></label>
    </div><aside className="post-publish-panel"><label className="form-field">Status<select name="status" value={status} onChange={e=>setStatus(e.target.value)}><option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option><option value="SCHEDULED">Scheduled</option><option value="ARCHIVED">Archived</option></select></label>{status==="SCHEDULED"&&<label className="form-field">Publish at<input type="datetime-local" required value={scheduleInput} onChange={e=>setScheduleInput(e.target.value)}/></label>}<input type="hidden" name="scheduledAt" value={status==="SCHEDULED"?scheduleIso:""}/>{state.error&&<p className="form-error" role="alert">{state.error}</p>}<button className="button button-dark" type="submit" disabled={pending}>{pending?"Saving…":status==="PUBLISHED"?"Publish post":status==="SCHEDULED"?"Schedule post":"Save draft"}</button>{post?<Link className="underlined-link" href={`/backoffice/posts/${post.id}/preview`} target="_blank" rel="noreferrer">Preview post ↗</Link>:<span className="editor-note">Save as a draft to preview it.</span>}<Link className="underlined-link" href="/backoffice/posts">Cancel</Link></aside>
  </form>
}
