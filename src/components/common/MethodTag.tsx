import styles from "../../styles/components/common/MethodTag.module.css";

const KNOWN = ["GET", "POST", "PUT", "PATCH", "DELETE"];

function MethodTag({ method }: { method: string }) {
  const name = method.toUpperCase();
  return (
    <span className={styles.tag} data-method={KNOWN.includes(name) ? name : "OTHER"}>
      {name}
    </span>
  );
}

export default MethodTag;
