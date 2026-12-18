import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import connectDB from '@/lib/db';
import Content from '@/models/Content';
import Category from '@/models/Category';
import {
  isLocalMockEnabled,
  getMockContents,
  createMockContent,
  updateMockContent,
  deleteMockContent,
} from '@/lib/localMockStore';

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && (error.name === 'MongooseServerSelectionError' || error.message.includes('ECONNREFUSED') || error.message.includes('MONGODB_URI'))) {
    return 'Banco de dados indisponível. Verifique a variável MONGODB_URI no .env.local.';
  }
  return fallback;
}

export async function POST(request: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const {
      name,
      categoryName,
      status,
      investment,
      startDate,
      endDate,
      certificationDate,
      expirationDate,
      manualHours,
      isPrivateOnProfile,
    } = body;

    if (!name || !String(name).trim()) {
      return NextResponse.json({ error: 'O nome do estudo é obrigatório.' }, { status: 400 });
    }

    if (isLocalMockEnabled()) {
      const mockCreated = createMockContent(userId, {
        name: String(name).trim(),
        categoryName: String(categoryName || '').trim() || 'Estudo Livre & Geral',
        status: status || 'Em Andamento',
        investment: Number(investment) || 0,
        manualHours: Number(manualHours) || 0,
        startDate,
        endDate,
        certificationDate,
        expirationDate,
        isPrivateOnProfile: Boolean(isPrivateOnProfile),
      });
      return NextResponse.json({ success: true, content: mockCreated }, { status: 201 });
    }

    await connectDB();

    const resolvedCategoryName = String(categoryName || '').trim() || 'Estudo Livre & Geral';
    let category = await Category.findOne({ name: resolvedCategoryName, userId });
    if (!category) {
      category = await Category.create({ name: resolvedCategoryName, userId });
    }

    const newContent = await Content.create({
      name: String(name).trim(),
      categoryId: category._id,
      userId,
      status: status || 'Em Andamento',
      investment: Number(investment) || 0,
      manualHours: Number(manualHours) || 0,
      startDate: startDate ? new Date(startDate) : new Date(),
      endDate: endDate ? new Date(endDate) : undefined,
      certificationDate: certificationDate ? new Date(certificationDate) : undefined,
      expirationDate: expirationDate ? new Date(expirationDate) : undefined,
      isPrivateOnProfile: Boolean(isPrivateOnProfile),
    });

    return NextResponse.json({ success: true, content: newContent }, { status: 201 });
  } catch (error) {
    console.error('Erro ao salvar conteúdo:', error);
    return NextResponse.json({ error: getErrorMessage(error, 'Erro interno no servidor') }, { status: 500 });
  }
}

export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    if (isLocalMockEnabled()) {
      const contents = getMockContents(userId);
      return NextResponse.json({ contents }, { status: 200 });
    }

    await connectDB();

    const contents = await Content.find({ userId })
      .populate('categoryId', 'name')
      .sort({ createdAt: -1 });

    return NextResponse.json({ contents }, { status: 200 });
  } catch (error) {
    console.error('Erro ao buscar conteúdos:', error);
    return NextResponse.json({ error: getErrorMessage(error, 'Erro interno no servidor') }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const body = await request.json();
    const {
      id,
      name,
      categoryName,
      status,
      investment,
      startDate,
      endDate,
      certificationDate,
      expirationDate,
      manualHours,
      isPrivateOnProfile,
    } = body;

    if (!id) {
      return NextResponse.json({ error: 'ID do registro ausente' }, { status: 400 });
    }

    if (name !== undefined && !String(name).trim()) {
      return NextResponse.json({ error: 'O nome do estudo não pode ficar vazio.' }, { status: 400 });
    }

    if (isLocalMockEnabled()) {
      const updatedMock = updateMockContent(userId, id, {
        ...(name !== undefined ? { name: String(name).trim() } : {}),
        ...(categoryName !== undefined ? { categoryName: String(categoryName || '').trim() || 'Estudo Livre & Geral' } : {}),
        ...(status !== undefined ? { status } : {}),
        ...(investment !== undefined ? { investment } : {}),
        ...(manualHours !== undefined ? { manualHours } : {}),
        ...(startDate !== undefined ? { startDate } : {}),
        ...(endDate !== undefined ? { endDate } : {}),
        ...(certificationDate !== undefined ? { certificationDate } : {}),
        ...(expirationDate !== undefined ? { expirationDate } : {}),
        ...(isPrivateOnProfile !== undefined ? { isPrivateOnProfile: Boolean(isPrivateOnProfile) } : {}),
      });
      if (!updatedMock) {
        return NextResponse.json({ error: 'Registro não encontrado' }, { status: 404 });
      }
      return NextResponse.json({ success: true, content: updatedMock }, { status: 200 });
    }

    await connectDB();

    const updateFields: Record<string, unknown> = {};

    if (name !== undefined) {
      updateFields.name = String(name).trim();
    }

    if (categoryName !== undefined) {
      const resolvedCategoryName = String(categoryName || '').trim() || 'Estudo Livre & Geral';
      let category = await Category.findOne({ name: resolvedCategoryName, userId });
      if (!category) {
        category = await Category.create({ name: resolvedCategoryName, userId });
      }
      updateFields.categoryId = category._id;
    }

    if (status !== undefined) updateFields.status = status;
    if (investment !== undefined) updateFields.investment = Number(investment) || 0;
    if (manualHours !== undefined) updateFields.manualHours = Number(manualHours) || 0;
    if (isPrivateOnProfile !== undefined) updateFields.isPrivateOnProfile = Boolean(isPrivateOnProfile);
    if (startDate !== undefined) updateFields.startDate = startDate ? new Date(startDate) : new Date();
    if (endDate !== undefined) updateFields.endDate = endDate ? new Date(endDate) : null;
    if (certificationDate !== undefined) updateFields.certificationDate = certificationDate ? new Date(certificationDate) : null;
    if (expirationDate !== undefined) updateFields.expirationDate = expirationDate ? new Date(expirationDate) : null;

    const updatedContent = await Content.findOneAndUpdate(
      { _id: id, userId },
      { $set: updateFields },
      { new: true }
    ).populate('categoryId', 'name');

    if (!updatedContent) {
      return NextResponse.json({ error: 'Registro não encontrado' }, { status: 404 });
    }

    return NextResponse.json({ success: true, content: updatedContent }, { status: 200 });
  } catch (error) {
    console.error('Erro ao atualizar conteúdo:', error);
    return NextResponse.json({ error: getErrorMessage(error, 'Erro interno no servidor') }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const url = new URL(request.url);
    const id = url.searchParams.get('id');

    if (!id) return NextResponse.json({ error: 'ID ausente' }, { status: 400 });

    if (isLocalMockEnabled()) {
      deleteMockContent(userId, id);
      return NextResponse.json({ success: true }, { status: 200 });
    }

    await connectDB();

    await Content.findOneAndDelete({ _id: id, userId });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Erro ao deletar conteúdo:', error);
    return NextResponse.json({ error: getErrorMessage(error, 'Erro interno no servidor') }, { status: 500 });
  }
}
