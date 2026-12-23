"use strict";
/* Xvn Studio formatter.
   Dependency-free, offline, and safe around strings/comments.
   Formats Xvn and other brace languages; JSON is pretty-printed.
   It deliberately does not guess Python block structure. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.StudioFormat = api;
})(typeof window !== "undefined" ? window : null, function () {
  const BRACE_LANGS = new Set([
    "xvn", "javascript", "typescript", "java", "c", "cpp", "php",
    "go", "rust", "kotlin", "swift", "css"
  ]);
  const OPERATORS = [
    "**=", "===", "!==", "...", "=>", "|>", "==", "!=", ">=", "<=",
    "&&", "||", "+=", "-=", "*=", "/=", "%=", "**", "++", "--",
    "?.", "::", "->", "=", "+", "-", "*", "/", "%", "<", ">", "!",
    "&", "|", "^", "~", "?", ":", ".", ",", ";"
  ];

  function isWordStart(ch) { return /[A-Za-z_$]/.test(ch || ""); }
  function isWord(ch) { return /[\w$]/.test(ch || ""); }

  function readString(code, start) {
    const quote = code[start];
    let i = start + 1;
    while (i < code.length) {
      if (code[i] === "\\") { i += 2; continue; }
      if (code[i] === quote) return i + 1;
      if (code[i] === "\n" && quote !== "`") return i;
      i++;
    }
    return i;
  }

  function readComment(code, start, lang) {
    if (code.startsWith("//", start) || (code[start] === "#" && lang !== "css")) {
      const end = code.indexOf("\n", start);
      return { end: end === -1 ? code.length : end, line: true };
    }
    if (code.startsWith("/*", start)) {
      const close = code.indexOf("*/", start + 2);
      return { end: close === -1 ? code.length : close + 2, line: false };
    }
    return null;
  }

  function tokenizeLine(line, lang) {
    const tokens = [];
    let i = 0;
    while (i < line.length) {
      const ch = line[i];
      if (/\s/.test(ch)) { i++; continue; }
      const comment = readComment(line, i, lang);
      if (comment) {
        tokens.push({ type: "comment", value: line.slice(i, comment.end).trim() });
        i = comment.end;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === "`") {
        const end = readString(line, i);
        tokens.push({ type: "string", value: line.slice(i, end) });
        i = end;
        continue;
      }
      if (/\d/.test(ch) || (ch === "." && /\d/.test(line[i + 1] || ""))) {
        const match = line.slice(i).match(/^(?:0[xX][0-9a-fA-F_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?)/);
        tokens.push({ type: "number", value: match[0] });
        i += match[0].length;
        continue;
      }
      if (isWordStart(ch)) {
        let end = i + 1;
        while (end < line.length && isWord(line[end])) end++;
        tokens.push({ type: "word", value: line.slice(i, end) });
        i = end;
        continue;
      }
      const op = OPERATORS.find(candidate => line.startsWith(candidate, i));
      if (op) {
        tokens.push({ type: "op", value: op });
        i += op.length;
        continue;
      }
      tokens.push({ type: "punct", value: ch });
      i++;
    }
    return tokens;
  }

  function isOperand(token) {
    return token && ["word", "number", "string"].includes(token.type) ||
      (token && [")", "]", "}", "++", "--"].includes(token.value));
  }

  function normalizeLine(line, lang) {
    const tokens = tokenizeLine(line, lang);
    let out = "";
    let questionDepth = 0;

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      const prev = tokens[i - 1];
      const value = token.value;
      if (value === "?") questionDepth++;
      if (!prev) { out += value; continue; }

      let space = true;
      if ([",", ";", ")", "]", ".", "?.", "::"].includes(value)) space = false;
      else if (["(", "[", ".", "?.", "::", "!"].includes(prev.value)) space = false;
      else if (value === "(") {
        space = prev.type === "word" &&
          ["if", "while", "for", "switch", "catch", "return"].includes(prev.value);
      } else if (value === "[") {
        space = !isOperand(prev);
      } else if (value === "{") {
        space = !["(", "[", "{", ","].includes(prev.value);
      } else if (value === "}") {
        space = prev.value !== "{";
      } else if (value === ":") {
        space = questionDepth > 0;
        if (questionDepth > 0) questionDepth--;
      } else if (prev.value === ":") {
        space = true;
      } else if (["++", "--"].includes(value)) {
        space = !isOperand(prev);
      } else if (["++", "--"].includes(prev.value)) {
        space = isOperand(token);
      } else if (["+", "-"].includes(value) && !isOperand(prev)) {
        // Unary sign: keep it attached to its operand, but separate it
        // from a preceding keyword/binary operator where readability needs it.
        space = prev.type === "word" || !["(", "[", "{", ",", "=", ":", "?"].includes(prev.value);
      } else if (["+", "-"].includes(prev.value) && !isOperand(tokens[i - 2])) {
        space = false;
      } else if (token.type === "comment") {
        space = true;
      }
      out += (space ? " " : "") + value;
    }
    return out;
  }

  function classifyBrace(current, prev, lang) {
    const text = current.trim();
    if (!prev) return "block";
    if (["=", "(", ",", "[", ":", "?", "return", "throw"].includes(prev)) return "expr";
    if (prev === "=>") return ["javascript", "typescript"].includes(lang) ? "block" : "expr";
    if (prev === ")") return "block";
    if (["else", "try", "do", "finally"].includes(prev)) return "block";
    if (/^(class|interface|enum|struct|trait|impl|namespace|module)\b/.test(text)) return "block";
    if (/^(if|elif|else|while|for|fn|function|match)\b/.test(text) && prev !== "=") {
      // `match value { ... }` is an expression; control-flow headers are blocks.
      return /^match\b/.test(text) ? "expr" : "block";
    }
    if (/^[A-Za-z_$][\w$]*$/.test(prev) && text === prev) return "block";
    if (/^(?:const|let|var)\s+/.test(text)) return "expr";
    return "block";
  }

  function formatBraceCode(code, lang) {
    const source = String(code || "").replace(/\r\n?/g, "\n").replace(/\t/g, "  ");
    const lines = [];
    const stack = []; // "block" | "expr"
    let buffer = "";
    let lineBlockDepth = 0;
    let lineContinuationDepth = 0;
    let parenDepth = 0;
    let bracketDepth = 0;
    let prevSignificant = "";
    let justSplit = false;

    const blockDepth = () => stack.filter(kind => kind === "block").length;
    const exprDepth = () => stack.filter(kind => kind === "expr").length;
    const continuationDepth = () => parenDepth + bracketDepth + exprDepth();

    function beginIfNeeded() {
      if (!buffer.trim()) {
        lineBlockDepth = blockDepth();
        lineContinuationDepth = continuationDepth();
      }
    }
    function append(text) {
      if (!text) return;
      beginIfNeeded();
      buffer += text;
      if (text.trim()) justSplit = false;
    }
    function endLine(forceBlank) {
      const text = buffer.trim();
      buffer = "";
      if (!text) {
        if (forceBlank && lines.length && lines[lines.length - 1].text && !justSplit) {
          lines.push({ text: "", depth: 0 });
        }
        return;
      }
      let depth = lineBlockDepth + lineContinuationDepth;
      if (/^[})\]]/.test(text)) depth--;
      lines.push({ text: normalizeLine(text, lang), depth: Math.max(0, depth) });
      justSplit = true;
    }

    for (let i = 0; i < source.length;) {
      const ch = source[i];

      if (ch === '"' || ch === "'" || ch === "`") {
        const end = readString(source, i);
        append(source.slice(i, end));
        prevSignificant = "string";
        i = end;
        continue;
      }

      const comment = readComment(source, i, lang);
      if (comment) {
        if (buffer.trim() && !buffer.endsWith(" ")) append(" ");
        append(source.slice(i, comment.end).trim());
        i = comment.end;
        if (comment.line) endLine(false);
        continue;
      }

      if (ch === "\n") {
        const wasBlank = !buffer.trim();
        endLine(wasBlank);
        i++;
        continue;
      }

      if (/\s/.test(ch)) {
        if (buffer && !buffer.endsWith(" ")) buffer += " ";
        i++;
        continue;
      }

      if (ch === "{") {
        // Join a brace typed on its own line to its header:
        //   if (age >= 18)      if (age >= 18) {
        //   {          ->         ...
        if (!buffer.trim() && lines.length) {
          const last = lines[lines.length - 1];
          if (last.text && !/[;{}]$/.test(last.text) &&
              /(?:\)|\belse|\btry|\bdo|\bfinally|\bclass\s+\w+(?:\s+extends\s+\w+)?)$/.test(last.text)) {
            lines.pop();
            buffer = last.text;
            lineBlockDepth = last.depth;
            lineContinuationDepth = 0;
          }
        }
        const kind = classifyBrace(buffer, prevSignificant, lang);
        if (buffer.trim() && !/[([{\s]$/.test(buffer)) append(" ");
        append("{");
        stack.push(kind);
        prevSignificant = "{";
        i++;
        if (kind === "block") endLine(false);
        continue;
      }

      if (ch === "}") {
        const depthBefore = blockDepth();
        const kind = stack.pop() || "block";
        if (kind === "block") {
          endLine(false);
          buffer = "}";
          lineBlockDepth = depthBefore;
          lineContinuationDepth = continuationDepth();
          justSplit = false;
        } else {
          append("}");
        }
        prevSignificant = "}";
        i++;

        if (kind === "block") {
          // Keep `} else {`, `} elif (...) {`, and `} catch (...) {` together,
          // even when typed on separate lines:
          //   }          } else {
          //   else  ->
          //   {
          let j = i;
          while (j < source.length && /\s/.test(source[j])) j++;
          const nextWord = source.slice(j).match(/^(else|elif|catch|finally)\b/);
          if (nextWord) {
            append(" " + nextWord[1]);
            prevSignificant = nextWord[1];
            i = j + nextWord[1].length;
          } else if (source[j] === ";" || source[j] === "," || source[j] === ")" || source[j] === "]") {
            // Let the punctuation branch attach it before deciding to split.
            i = j;
          } else {
            endLine(false);
          }
        }
        continue;
      }

      if (ch === "(") parenDepth++;
      if (ch === ")") parenDepth = Math.max(0, parenDepth - 1);
      if (ch === "[") bracketDepth++;
      if (ch === "]") bracketDepth = Math.max(0, bracketDepth - 1);

      append(ch);
      prevSignificant = ch;
      i++;

      if (ch === ";" && parenDepth === 0 && bracketDepth === 0 &&
          (stack.length === 0 || stack[stack.length - 1] === "block")) {
        endLine(false);
      }
    }
    endLine(false);

    while (lines.length && !lines[0].text) lines.shift();
    while (lines.length && !lines[lines.length - 1].text) lines.pop();
    const cleaned = [];
    for (const line of lines) {
      if (!line.text && (!cleaned.length || !cleaned[cleaned.length - 1].text)) continue;
      cleaned.push(line);
    }
    if (!cleaned.length) return "";
    return cleaned.map(line => line.text ? "  ".repeat(line.depth) + line.text : "").join("\n") + "\n";
  }

  function formatCode(code, lang) {
    const language = String(lang || "xvn").toLowerCase();
    const source = String(code || "");
    if (!source.trim()) return "";
    if (language === "json") {
      return JSON.stringify(JSON.parse(source), null, 2) + "\n";
    }
    if (!BRACE_LANGS.has(language)) return null;
    return formatBraceCode(source, language);
  }

  function indentForNewLine(codeBeforeCursor, lang) {
    const lines = String(codeBeforeCursor || "").split("\n");
    const current = lines[lines.length - 1] || "";
    const base = (current.match(/^\s*/) || [""])[0].replace(/\t/g, "  ");
    const trimmed = current.trim();
    if (/\{\s*$/.test(trimmed) || (lang === "python" && /:\s*$/.test(trimmed))) {
      return base + "  ";
    }
    return base;
  }

  /* ---------- auto-format while typing ----------
     Formatting on every keystroke would fight the typist, so the editor
     calls autoFormat() after a short pause and applies the result only
     when it is provably safe:
       - supported language, collapsed selection, non-empty code
       - cursor not inside a string or comment (spaces there are content,
         and cursor mapping by non-whitespace would land in the wrong spot)
       - cursor not right after a space/tab or on a fresh indented line
         (the typist is mid-spacing; trimming would eat the next word)
       - formatted output has the exact same non-whitespace characters,
         so auto-format can only move whitespace, never change code. */
  function mapCursor(oldCode, newCode, cursor) {
    const old = String(oldCode || ""), next = String(newCode || "");
    const pos = Math.max(0, Math.min(cursor || 0, old.length));
    let wanted = 0;
    for (let i = 0; i < pos; i++) if (!/\s/.test(old[i])) wanted++;
    if (!wanted) return 0;
    let seen = 0;
    for (let i = 0; i < next.length; i++) {
      if (!/\s/.test(next[i]) && ++seen === wanted) return i + 1;
    }
    return next.length;
  }

  function cursorInStringOrComment(code, cursor, lang) {
    const source = String(code || "");
    const pos = Math.max(0, Math.min(cursor || 0, source.length));
    let i = 0;
    while (i < pos) {
      const ch = source[i];
      if (ch === '"' || ch === "'" || ch === "`") {
        const end = readString(source, i);
        if (pos > i && pos < end) return true;
        // Unterminated string running to the cursor: still inside it.
        if (end >= pos && source[end - 1] !== ch) return true;
        i = Math.max(end, i + 1);
        continue;
      }
      const comment = readComment(source, i, lang);
      if (comment) {
        if (pos > i && pos <= comment.end) return true;
        i = Math.max(comment.end, i + 1);
        continue;
      }
      i++;
    }
    return false;
  }

  const stripWhitespace = code => String(code || "").replace(/\s+/g, "");

  function autoFormat(code, lang, cursor, selectionEnd) {
    const language = String(lang || "xvn").toLowerCase();
    const source = String(code || "");
    if (!source.trim() || !cursor) return null;
    if (selectionEnd != null && selectionEnd !== cursor) return null;
    if (!BRACE_LANGS.has(language) && language !== "json") return null;
    const before = source[cursor - 1];
    if (before === " " || before === "\t") return null;
    const lineStart = source.lastIndexOf("\n", cursor - 1) + 1;
    if (!source.slice(lineStart, cursor).trim()) return null; // fresh indented line
    if (cursorInStringOrComment(source, cursor, language)) return null;
    let formatted;
    try { formatted = formatCode(source, language); } catch (e) { return null; }
    if (!formatted || formatted === source) return null;
    if (stripWhitespace(formatted) !== stripWhitespace(source)) return null;
    return { code: formatted, cursor: mapCursor(source, formatted, cursor) };
  }

  return { formatCode, formatBraceCode, indentForNewLine, mapCursor, cursorInStringOrComment, autoFormat, supported: lang => BRACE_LANGS.has(String(lang || "").toLowerCase()) || lang === "json" };
});
