#!/bin/bash

# Optimizaciones para Ollama en GPU A1000 (4GB VRAM)
export OLLAMA_MAX_VRAM=4294967296
export OLLAMA_CONTEXT_LENGTH=16384

echo "Variables de entorno configuradas para RTX A1000:"
echo "OLLAMA_MAX_VRAM=$OLLAMA_MAX_VRAM (4GB)"
echo "OLLAMA_CONTEXT_LENGTH=$OLLAMA_CONTEXT_LENGTH"

# Instrucciones para Claude Code / OpenCode
echo ""
echo "Uso recomendado:"
echo "opencode --model ollama/mistral-nemo-opt"
echo "claude --model ollama/mistral-nemo-opt"
echo ""
echo "En LM Studio, carga el modelo y fija el Context Window a 16384 manualmente."
