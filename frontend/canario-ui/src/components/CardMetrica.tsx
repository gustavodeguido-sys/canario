interface Props {
  rotulo: string
  valor: string
  nota: string
}

export function CardMetrica({ rotulo, valor, nota }: Props) {
  return (
    <div className="card-metrica">
      <span className="card-metrica-rotulo">{rotulo}</span>
      <strong className="card-metrica-valor">{valor}</strong>
      <span className="texto-suave">{nota}</span>
    </div>
  )
}
