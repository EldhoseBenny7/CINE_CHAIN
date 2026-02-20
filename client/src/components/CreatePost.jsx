import { useEffect, useState } from "react";
import { Image, Video } from "lucide-react";
import api from "../services/api";

export default function CreatePost({
  onPostCreated,
  endpoint = "/user/posts",
  placeholder = "Share something with CineChain...",
  submitLabel = "Post"
}) {
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];

    if (selectedFile) {
      const fileType = selectedFile.type;
      if (fileType.startsWith("image/") || fileType.startsWith("video/")) {
        setFile(selectedFile);
        setPreview(URL.createObjectURL(selectedFile));
        setError("");
      } else {
        setError("Invalid file type. Please select an image or video.");
        setFile(null);
        setPreview(null);
      }
    }

    e.target.value = "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!caption.trim()) {
      setError("Caption cannot be empty.");
      return;
    }

    const formData = new FormData();
    formData.append("caption", caption);
    if (file) {
      formData.append("media", file);
    }

    try {
      const token = localStorage.getItem("token");
      const res = await api.post(endpoint, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data"
        }
      });

      onPostCreated(res.data);
      setCaption("");
      setFile(null);
      setPreview(null);
      setError("");
    } catch (err) {
      console.error("Failed to create post", err);
      setError("Failed to create post. Please try again.");
    }
  };

  return (
    <div className="bg-white rounded-xl shadow p-4">
      <form onSubmit={handleSubmit}>
        <textarea
          placeholder={placeholder}
          className="w-full p-3 border rounded resize-none"
          rows="3"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
        />

        {preview && (
          <div className="mt-3">
            {file.type.startsWith("image/") ? (
              <img src={preview} alt="Preview" className="rounded-lg max-h-60" />
            ) : (
              <video src={preview} controls className="rounded-lg max-h-60" />
            )}
          </div>
        )}

        {error && <p className="text-red-500 text-sm mt-2">{error}</p>}

        <div className="flex flex-wrap justify-between items-center gap-3 mt-3">
          <div className="flex items-center gap-3">
            <input
              id="post-image"
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <label
              htmlFor="post-image"
              className="inline-flex items-center gap-2 px-3 py-2 rounded border border-slate-200 text-slate-700 text-sm cursor-pointer hover:bg-slate-50"
            >
              <Image className="w-4 h-4" aria-hidden="true" />
              Image
            </label>

            <input
              id="post-video"
              type="file"
              accept="video/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <label
              htmlFor="post-video"
              className="inline-flex items-center gap-2 px-3 py-2 rounded border border-slate-200 text-slate-700 text-sm cursor-pointer hover:bg-slate-50"
            >
              <Video className="w-4 h-4" aria-hidden="true" />
              Video
            </label>
          </div>
          <button
            type="submit"
            className="px-6 py-2 bg-amber-500 text-white rounded"
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
