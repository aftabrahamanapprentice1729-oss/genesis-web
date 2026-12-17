export function Exhibit({title, description, children, understanding, mathematics, evidence}) {
  return <section className="exhibit">
    <h2>{title}</h2><p>{description}</p>
    {children}
    {understanding&&<div className="exhibit-understanding"><h3>What happened?</h3>{understanding}</div>}
    {mathematics&&<details><summary>Explore the mathematics</summary>{mathematics}</details>}
    {evidence&&<details><summary>View the research evidence</summary>{evidence}</details>}
  </section>;
}
