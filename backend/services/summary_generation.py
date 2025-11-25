"""
Serviço para geração de resumos executivos de reuniões usando IA.
"""
import os
from typing import Optional
from openai import OpenAI

def get_openai_client():
    """Get OpenAI client with API key from environment"""
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key or api_key.strip() == "":
        raise ValueError(
            "OPENAI_API_KEY environment variable is not set. "
            "Please set it in your .env file or environment variables. "
            "Get your API key from: https://platform.openai.com/api-keys"
        )
    return OpenAI(api_key=api_key)

def generate_executive_summary(
    transcription_content: str,
    company_name: Optional[str] = None,
    entrepreneur_name: Optional[str] = None,
    meeting_date: Optional[str] = None
) -> Optional[str]:
    """
    Gera um resumo executivo da reunião usando OpenAI LLM.
    
    Args:
        transcription_content: Conteúdo completo da transcrição
        company_name: Nome da empresa (opcional)
        entrepreneur_name: Nome do empreendedor (opcional)
        meeting_date: Data da reunião (opcional)
    
    Returns:
        Resumo executivo em português brasileiro
    """
    if not transcription_content:
        return None
    
    # Construir contexto adicional
    context_info = ""
    if company_name:
        context_info += f"\nEmpresa: {company_name}"
    if entrepreneur_name:
        context_info += f"\nEmpreendedor: {entrepreneur_name}"
    if meeting_date:
        context_info += f"\nData da reunião: {meeting_date}"
    
    system_prompt = """Você é um especialista em criar resumos executivos de reuniões de consultoria empresarial.
Sua tarefa é criar um resumo executivo claro, conciso e profissional da reunião, destacando:
- Principais tópicos discutidos
- Decisões tomadas
- Ações acordadas
- Desafios identificados
- Oportunidades mencionadas
- Próximos passos

O resumo deve ser em português brasileiro, profissional e direto ao ponto.
Use markdown para formatar o texto:
- Use **negrito** para destacar pontos importantes
- Use listas com - ou * para itens
- Use ## para subtítulos de seções principais
- Use parágrafos curtos e estrutura clara."""
    
    user_prompt = f"""Transcrição da reunião:{context_info}

{transcription_content}

Crie um resumo executivo profissional desta reunião, destacando os pontos mais importantes de forma clara e concisa."""
    
    try:
        client = get_openai_client()
        response = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            temperature=0.3,  # Baixa temperatura para resumos consistentes
            max_tokens=1000  # Limitar tamanho do resumo
        )
        
        summary = response.choices[0].message.content
        return summary.strip() if summary else None
        
    except Exception as e:
        print(f"Erro ao gerar resumo executivo: {e}")
        return None

