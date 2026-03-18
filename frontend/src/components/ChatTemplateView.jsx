import React from "react";
import { isSpecialToken } from "../utils";

function highlightSpecialTokens(text) {
  // Split by special token patterns and highlight them
  const parts = text.split(/(<[|/]?[^>]+[|/]?>)/g);
  return parts.map((part, i) => {
    if (isSpecialToken(part)) {
      return (
        <span key={i} className="template-special-token">
          {part}
        </span>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export default function ChatTemplateView({ data }) {
  if (!data) return null;

  return (
    <>
      <div className="panel-title">Chat Template Comparison</div>
      <div className="template-compare">
        {/* Raw Input */}
        <div className="template-side">
          <div className="template-side-header">Raw Messages</div>
          <div className="template-side-body">{data.raw}</div>
        </div>

        {/* Formatted (with special tokens highlighted) */}
        <div className="template-side">
          <div className="template-side-header">
            Formatted for Model (chat_template applied)
          </div>
          <div className="template-side-body">
            {highlightSpecialTokens(data.formatted)}
          </div>
        </div>
      </div>
    </>
  );
}
