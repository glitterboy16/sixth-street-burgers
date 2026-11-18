import Corner from "@/components/kit/Corner";
import Line from "@/components/kit/Line";
import Checker from "@/components/kit/Checker";
import { dict, type Lang } from "@/i18n";

export default function Statement({ lang }: { lang: Lang }) {
  const t = dict(lang);
  const [a, b, c] = t.statement.lines;
  return (
    <section className="sec sec--checker statement">
      <Corner pos="tr">{t.statement.corner}</Corner>
      <div className="statement__grid">
        <div className="statement__copy">
          <h2 className="display">
            <Line>{a}</Line>
            <Line delay="0.08s">{b}</Line>
            <Line delay="0.16s" className="accent-red">
              {c}
            </Line>
          </h2>
          <div className="statement__sub">
            <p className="mono">{t.statement.sub}</p>
          </div>
        </div>
      </div>
      <Checker />
    </section>
  );
}
