import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";

export default function AuditeeResponse() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    // Redirect to the unified schedule page which handles responses via modal
    navigate("/audit-schedule", { state: location.state, replace: true });
  }, [navigate, location.state]);

  return null;
}
