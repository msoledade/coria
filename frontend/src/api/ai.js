import client from './client'

export const processTranscription = async (transcriptionId) => {
  const response = await client.post(`/api/ai/process-transcription/${transcriptionId}`)
  return response.data
}

