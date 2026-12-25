import { useState, type FormEvent } from "react";
import { subscribe } from "@/lib/subscribe";

const Newsletter = () => {
  const [state, setState] = useState<"idle" | "sending" | "done" | "failed">("idle");

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setState("sending");
    const ok = await subscribe(String(new FormData(form).get("email")));
    if (ok) form.reset();
    setState(ok ? "done" : "failed");
  };

  return (
    <form className="news" onSubmit={onSubmit}>
      <label htmlFor="email">Newsletter</label>
      <p>hear my occasional thoughts on building.</p>
      <div>
        <input id="email" name="email" type="email" required autoComplete="email" placeholder="you@email.com" />
        <button className="btn" disabled={state === "sending"}>Subscribe</button>
      </div>
      <output>
        {state === "done" && "Thanks for subscribing."}
        {state === "failed" && "That didn't go through. Please try again."}
      </output>
    </form>
  );
};

export default Newsletter;
