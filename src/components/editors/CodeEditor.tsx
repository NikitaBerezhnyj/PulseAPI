import CodeMirror, { Extension } from "@uiw/react-codemirror";
import { EditorView } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { createTheme } from "@uiw/codemirror-themes";
import styles from "../../styles/components/editors/CodeEditor.module.css";

const selection = "color-mix(in srgb, var(--color-accent) 30%, transparent)";

const appTheme = createTheme({
  theme: "dark",
  settings: {
    background: "var(--color-bg)",
    foreground: "var(--color-text)",
    caret: "var(--color-accent)",
    selection,
    selectionMatch: "var(--color-surface-alt)",
    lineHighlight: "color-mix(in srgb, var(--color-text) 4%, transparent)",
    gutterBackground: "var(--color-bg)",
    gutterForeground: "var(--color-text-disabled)",
    gutterBorder: "transparent",
    gutterActiveForeground: "var(--color-text-muted)"
  },
  styles: [
    { tag: t.comment, color: "var(--color-text-muted)", fontStyle: "italic" },
    { tag: t.string, color: "var(--color-success)" },
    { tag: [t.number, t.bool, t.null], color: "var(--color-warning)" },
    { tag: [t.propertyName, t.tagName], color: "var(--color-text)" },
    { tag: t.keyword, color: "var(--color-text)", fontWeight: "var(--font-weight-lg)" },
    { tag: t.attributeName, color: "var(--color-text-muted)" },
    { tag: t.attributeValue, color: "var(--color-success)" },
    { tag: [t.punctuation, t.angleBracket], color: "var(--color-text-muted)" }
  ]
});

const fontExtension = EditorView.theme({
  "&": {
    fontSize: "var(--font-size-md)",
    height: "100%"
  },
  ".cm-scroller": {
    overflow: "auto",
    fontFamily: "var(--font-family-mono)",
    lineHeight: "1.6"
  },
  ".cm-content": {
    padding: "var(--space-md) 0",
    caretColor: "var(--color-accent)"
  },
  ".cm-line": {
    padding: "0 var(--space-md)"
  },
  ".cm-gutters": {
    minWidth: "40px",
    padding: "0 var(--space-sm)"
  },
  ".cm-activeLineGutter": {
    backgroundColor: "transparent"
  },
  ".cm-cursor": {
    borderLeftColor: "var(--color-accent)"
  },
  // the wrapper draws the focus ring in place of these
  "&.cm-focused": {
    outline: "none"
  },
  ".cm-content:focus-visible": {
    outline: "none"
  },
  ".cm-panels, .cm-textfield, .cm-button": {
    background: "var(--color-surface)",
    color: "var(--color-text)",
    border: "1px solid var(--color-border)",
    backgroundImage: "none"
  },
  ".cm-tooltip": {
    background: "var(--color-surface)",
    color: "var(--color-text)",
    border: "1px solid var(--color-border)"
  },
  ".cm-tooltip-autocomplete ul li[aria-selected]": {
    background: "var(--color-surface-alt)",
    color: "var(--color-accent)"
  },
  ".cm-selectionBackground, ::selection": {
    backgroundColor: `${selection} !important`
  }
});

interface CodeEditorProps {
  value: string;
  onChange?: (value: string) => void;
  extensions?: Extension[];
  readOnly?: boolean;
  placeholder?: string;
  minHeight?: string;
  maxHeight?: string;
}

export function CodeEditor({
  value,
  onChange,
  extensions = [],
  readOnly = false,
  placeholder,
  minHeight = "120px",
  maxHeight = "100%"
}: CodeEditorProps) {
  return (
    <div className={styles.wrapper} style={{ minHeight, maxHeight }}>
      <CodeMirror
        value={value}
        onChange={onChange}
        theme={appTheme}
        readOnly={readOnly}
        placeholder={placeholder}
        basicSetup={{
          lineNumbers: true,
          foldGutter: true,
          dropCursor: false,
          allowMultipleSelections: false,
          indentOnInput: true,
          bracketMatching: true,
          autocompletion: true,
          highlightActiveLine: true,
          highlightSelectionMatches: true,
          closeBrackets: true,
          searchKeymap: true
        }}
        extensions={[fontExtension, ...extensions]}
        style={{ height: "100%" }}
      />
    </div>
  );
}
