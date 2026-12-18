type SaveStatus = "idle" | "pending" | "success" | "error";

export default function ResultSaveStatus({ status }: { status: SaveStatus }) {
  if (status === "idle") return null;
  return (
    <p role="status" className="text-sm text-muted-foreground mb-4">
      {status === "success"
        ? "Your result is saved."
        : status === "error"
          ? "Your result could not be saved. These results are only shown here."
          : "Saving your result…"}
    </p>
  );
}