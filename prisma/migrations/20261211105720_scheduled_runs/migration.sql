-- CreateTable
CREATE TABLE "corridas_programadas" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "fecha" TEXT NOT NULL,
    "estado" TEXT NOT NULL,
    "tipo_fallo" TEXT,
    "iniciada_en" TIMESTAMP(3) NOT NULL,
    "terminada_en" TIMESTAMP(3),

    CONSTRAINT "corridas_programadas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "corridas_programadas_usuario_id_fecha_key" ON "corridas_programadas"("usuario_id", "fecha");

-- AddForeignKey
ALTER TABLE "corridas_programadas" ADD CONSTRAINT "corridas_programadas_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
