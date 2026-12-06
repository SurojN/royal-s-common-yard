"use client";
import {useState} from "react";
import {deletePost} from "./actions";
export function DeletePostButton({id}:{id:string}){const [pending,setPending]=useState(false);return <form action={async(form)=>{if(!window.confirm("Permanently delete this post? This cannot be undone."))return;setPending(true);await deletePost(form);setPending(false)}}><input type="hidden" name="id" value={id}/><button type="submit" disabled={pending}>{pending?"Deleting…":"Delete"}</button></form>}
